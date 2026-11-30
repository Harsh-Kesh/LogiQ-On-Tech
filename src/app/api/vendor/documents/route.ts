import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, addRuntimeVendorDoc } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logAuditEvent } from '@/lib/audit';
import { cleanText, textError } from '@/lib/validation';

const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.doc', '.docx'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB limit
// Must match the Document Type options on the vendor dashboard.
const DOC_TYPES = [
  'ATO ABN Registration Certificate',
  'Public Liability Insurance Policy',
  'ISO Quality & Compliance Cert',
  'Trade License & Accreditation',
];
// Leading bytes for each allowed extension, so a renamed file (e.g. .exe -> .pdf) is rejected.
const FILE_SIGNATURES: Record<string, number[]> = {
  '.pdf': [0x25, 0x50, 0x44, 0x46], // %PDF
  '.png': [0x89, 0x50, 0x4e, 0x47],
  '.jpg': [0xff, 0xd8, 0xff],
  '.jpeg': [0xff, 0xd8, 0xff],
  '.doc': [0xd0, 0xcf, 0x11, 0xe0], // OLE2
  '.docx': [0x50, 0x4b, 0x03, 0x04], // ZIP
};

// Once a compliance document is uploaded, the vendor who submitted it can no longer
// view or download it — only the Platform Owner can, from the Vendor Directory review
// screen. That's why GET here never returns fileUrl and there's no DELETE. Re-upload
// for the same doc type is only allowed once — if the Owner has since rejected it, a
// fresh upload is the vendor's one way to correct and resubmit; a PENDING or already
// APPROVED submission can't be silently replaced.
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (!user || user.role !== 'VENDOR') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const vendor = await prisma.vendor.findUnique({
    where: { userId: user.id },
    include: { docs: { orderBy: { uploadedAt: 'desc' } } },
  });

  const docs = (vendor?.docs || []).map((d) => ({
    id: d.id,
    docType: d.docType,
    fileName: d.fileName,
    fileSize: Number(d.fileSize),
    status: d.status,
    uploadedAt: d.uploadedAt.toISOString(),
  }));

  return NextResponse.json({ docs });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (!user || user.role !== 'VENDOR') {
    return NextResponse.json({ error: 'Unauthorized: Vendor access required.' }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => null);
    const docType = typeof body?.docType === 'string' ? body.docType : '';
    const fileName = cleanText(body?.fileName);
    const fileSize = Number(body?.fileSize);
    const dataUrl = typeof body?.fileDataUrl === 'string' ? body.fileDataUrl : typeof body?.fileUrl === 'string' ? body.fileUrl : '';

    if (!docType || !fileName || !body?.fileSize) {
      return NextResponse.json({ error: 'Document type, file name, and file size are required.' }, { status: 400 });
    }
    if (!DOC_TYPES.includes(docType)) {
      return NextResponse.json({ error: 'Select a valid document type.' }, { status: 400 });
    }
    const nameError = textError(fileName, 'File name', { max: 200 }) || (/[\\/]/.test(fileName) ? 'File name cannot contain slashes.' : null);
    if (nameError) return NextResponse.json({ error: nameError }, { status: 400 });
    if (!Number.isInteger(fileSize) || fileSize <= 0) {
      return NextResponse.json({ error: 'Invalid file size.' }, { status: 400 });
    }

    // 1. Validate File Extension
    const ext = '.' + fileName.split('.').pop()?.toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json(
        {
          error: `Invalid file format (${ext}). Only PDF, PNG, JPG, JPEG, DOC, and DOCX files are permitted for compliance uploads.`,
        },
        { status: 400 }
      );
    }

    // 2. Validate File Size
    if (fileSize > MAX_FILE_SIZE) {
      const sizeMB = (fileSize / (1024 * 1024)).toFixed(2);
      return NextResponse.json(
        {
          error: `File size exceeds 5MB limit (${sizeMB} MB). Please compress your document before uploading.`,
        },
        { status: 400 }
      );
    }

    // 3. The file itself must be sent as a base64 data URL; verify its real size and type.
    const match = /^data:[^,]*;base64,([A-Za-z0-9+/]*={0,2})$/.exec(dataUrl);
    if (!match) {
      return NextResponse.json({ error: 'The document file is missing or unreadable. Please select it again.' }, { status: 400 });
    }
    const bytes = Buffer.from(match[1], 'base64');
    if (bytes.length > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'File size exceeds 5MB limit. Please compress your document before uploading.' }, { status: 400 });
    }
    if (bytes.length !== fileSize) {
      return NextResponse.json({ error: 'The uploaded file is incomplete. Please select it again.' }, { status: 400 });
    }
    if (!FILE_SIGNATURES[ext].every((b, i) => bytes[i] === b)) {
      return NextResponse.json({ error: `This file's contents don't match its ${ext} extension.` }, { status: 400 });
    }

    // Block re-upload once a submission for this doc type exists, unless it was
    // rejected — that's the vendor's only path to correct and resubmit.
    const vendor = await prisma.vendor.findUnique({
      where: { userId: user.id },
      include: { docs: true },
    });
    const existingSubmission = vendor?.docs.find((d) => d.docType === docType);
    if (existingSubmission && existingSubmission.status !== 'REJECTED') {
      return NextResponse.json(
        { error: `${docType} has already been submitted (status: ${existingSubmission.status}) and can't be replaced unless it's rejected.` },
        { status: 400 }
      );
    }

    const actualFileUrl = dataUrl;
    const replaced = Boolean(existingSubmission);

    const savedDoc = await addRuntimeVendorDoc(user.email, {
      docType,
      fileName,
      fileUrl: actualFileUrl,
      fileSize: Number(fileSize),
      status: 'PENDING',
    });

    await logAuditEvent({
      userId: user.id,
      role: 'VENDOR',
      action: replaced ? 'COMPLIANCE_DOC_REPLACED' : 'COMPLIANCE_DOC_UPLOADED',
      module: 'VENDOR_MANAGEMENT',
      targetId: savedDoc?.id,
      payloadJson: {
        docType,
        fileName,
        fileSize,
        actionType: replaced ? 'REPLACED_EXISTING' : 'NEW_UPLOAD',
      },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: replaced
        ? `Existing ${docType} has been replaced with the new file and reset to PENDING review.`
        : `${docType} uploaded successfully.`,
      doc: {
        id: savedDoc?.id,
        docType,
        fileName,
        fileSize: Number(fileSize),
        status: 'PENDING',
        uploadedAt: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error('Vendor document upload error:', error);
    return NextResponse.json({ error: error.message || 'Failed to upload compliance document' }, { status: 500 });
  }
}
