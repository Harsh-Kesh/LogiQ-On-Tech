'use client';

import { useState, useEffect } from 'react';
import { DataTable, Column } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { Toast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { FileUpload } from '@/components/ui/FileUpload';
import { BarcodeRenderer } from '@/components/ui/BarcodeRenderer';
import { CategoryTree } from '@/components/ui/CategoryTree';
import { CategoryItem } from '@/lib/categories';
import { UnitOfMeasureItem } from '@/lib/uom';
import { cleanText, textError, emailError, intError, moneyError, priceError } from '@/lib/validation';
import * as XLSX from 'xlsx';
import {
  Package,
  Plus,
  Search,
  Filter,
  Barcode as BarcodeIcon,
  Upload,
  FolderTree,
  Ruler,
  Eye,
  Edit2,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  Tag,
  DollarSign,
  Layers,
  Sparkles,
  Store,
  Building2,
  Shield,
  X,
} from 'lucide-react';

const SKU_RE = /^[A-Z0-9][A-Z0-9._\/-]{1,49}$/i;
const BARCODE_RE = /^\d{8,14}$/; // EAN-8 / UPC-A / EAN-13 / GTIN-14
const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9 ._\/-]*$/;

interface StatusHistoryItem {
  from: string;
  to: string;
  changedBy: string;
  changedAt: string;
  reason?: string;
}

interface ItemMaster {
  id: string;
  sku: string;
  barcode: string;
  itemName: string;
  description?: string;
  imageUrl?: string;
  publishToStore?: boolean;
  storeDescription?: string;
  storeImages?: string[];
  costPrice: number;
  sellingPrice: number;
  marginPercent?: number;
  markupPercent?: number;
  moq?: number;
  status: 'ACTIVE' | 'DRAFT' | 'DISCONTINUED';
  vendorId?: string | null;
  vendorName?: string;
  categoryId?: string;
  categoryName?: string;
  uomId?: string;
  uomCode?: string;
  uomName?: string;
  attributes?: Record<string, string>;
  statusHistory?: StatusHistoryItem[];
  manufacturerCode?: string;
  supplierItemCode?: string;
  supplierEmail?: string;
  leadTimeDays?: number;
  mrq?: number;
  serialTracked?: boolean;
  batchTracked?: boolean;
  warrantyPeriodMonths?: number;
  warrantyStartRule?: string;
  taxPercent?: number;
  createdAt: string;
  updatedAt: string;
}

export default function MasterDataItemsPage() {
  const [items, setItems] = useState<ItemMaster[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [uoms, setUoms] = useState<UnitOfMeasureItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filters State
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [uomFilter, setUomFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [attrFilterKey, setAttrFilterKey] = useState('');
  const [attrFilterVal, setAttrFilterVal] = useState('');

  // Active Tab: 'ITEMS' | 'CATEGORIES' | 'UOM'
  const [activeTab, setActiveTab] = useState<'ITEMS' | 'CATEGORIES' | 'UOM'>('ITEMS');

  // Modals
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [isUomModalOpen, setIsUomModalOpen] = useState(false);

  // Selected item for detail view / editing
  const [selectedItem, setSelectedItem] = useState<ItemMaster | null>(null);

  // Form State - Item
  const [formId, setFormId] = useState<string | null>(null);
  const [itemName, setItemName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [moq, setMoq] = useState('1');
  const [status, setStatus] = useState<'ACTIVE' | 'DRAFT' | 'DISCONTINUED'>('ACTIVE');
  const [description, setDescription] = useState('');
  const [publishToStore, setPublishToStore] = useState(false);
  const [storeDescription, setStoreDescription] = useState('');
  const [storeImages, setStoreImages] = useState<string[]>([]);
  const [storeImageError, setStoreImageError] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [uomId, setUomId] = useState('');
  const [registeredVendors, setRegisteredVendors] = useState<Array<{ id: string; companyName: string; poEmail?: string; apEmail?: string }>>([]);
  const [primaryVendorId, setPrimaryVendorId] = useState('');
  const [primaryVendorName, setPrimaryVendorName] = useState('');
  const [additionalVendors, setAdditionalVendors] = useState<Array<{ vendorName: string; costPrice: string }>>([]);
  const [pricingMode, setPricingMode] = useState<'price' | 'margin' | 'markup'>('price');
  const [marginInput, setMarginInput] = useState('');
  const [markupInput, setMarkupInput] = useState('');
  const [attrPairs, setAttrPairs] = useState<Array<{ key: string; value: string }>>([
    { key: 'IP Rating', value: 'IP65' },
  ]);
  const [governanceError, setGovernanceError] = useState('');
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [mdmErrors, setMdmErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Supply chain & warranty form state
  const [manufacturerCode, setManufacturerCode] = useState('');
  const [supplierItemCode, setSupplierItemCode] = useState('');
  const [supplierEmail, setSupplierEmail] = useState('');
  const [serialTracked, setSerialTracked] = useState(false);
  const [batchTracked, setBatchTracked] = useState(false);
  const [warrantyPeriodMonths, setWarrantyPeriodMonths] = useState('');
  const [warrantyStartRule, setWarrantyStartRule] = useState('DELIVERY_DATE');
  const [taxPercent, setTaxPercent] = useState('');

  // Form State - New Category
  const [catName, setCatName] = useState('');
  const [catParentId, setCatParentId] = useState('');
  
  // Edit Category State
  const [isEditCatModalOpen, setIsEditCatModalOpen] = useState(false);
  const [editCatId, setEditCatId] = useState('');
  const [editCatName, setEditCatName] = useState('');

  // Form State - New UOM
  const [uomCode, setUomCode] = useState('');
  const [uomName, setUomName] = useState('');
  const [uomDesc, setUomDesc] = useState('');

  // Edit UOM State
  const [isEditUomModalOpen, setIsEditUomModalOpen] = useState(false);
  const [editUomId, setEditUomId] = useState('');
  const [editUomName, setEditUomName] = useState('');
  const [editUomDesc, setEditUomDesc] = useState('');

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => setMdmErrors({}), [isCatModalOpen, isEditCatModalOpen, isUomModalOpen, isEditUomModalOpen]);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [itemsRes, catRes, uomRes, vndRes] = await Promise.all([
        fetch('/api/mdm/items'),
        fetch('/api/mdm/categories'),
        fetch('/api/mdm/uom'),
        fetch('/api/admin/vendors'),
      ]);
      const itemsData = await itemsRes.json();
      const catData = await catRes.json();
      const uomData = await uomRes.json();
      const vndData = vndRes.ok ? await vndRes.json() : { vendors: [] };

      setItems(itemsData.items || []);
      setCategories(catData.categories || []);
      setUoms(uomData.uoms || []);
      setRegisteredVendors(
        (vndData.vendors || [])
          .filter((v: any) => v.status === 'APPROVED' && v.companyName)
          .map((v: any) => ({ id: v.id, companyName: v.companyName as string, poEmail: v.poEmail || '', apEmail: v.apEmail || '' }))
      );
    } catch (e) {
      setToast({ message: 'Failed to load Master Data.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const openNewItemModal = () => {
    setFormId(null);
    setItemName('');
    setSku('');
    setBarcode('');
    setCostPrice('');
    setSellingPrice('');
    setMoq('1');
    setStatus('ACTIVE');
    setDescription('');
    setPublishToStore(false);
    setStoreDescription('');
    setStoreImages([]);
    setStoreImageError('');
    setCategoryId('');
    setUomId('');
    setPrimaryVendorId('');
    setPrimaryVendorName('');
    setAdditionalVendors([]);
    setPricingMode('price');
    setMarginInput('');
    setMarkupInput('');
    setAttrPairs([{ key: 'IP Rating', value: 'IP65' }]);
    setGovernanceError('');
    setItemErrors({});
    setManufacturerCode('');
    setSupplierItemCode('');
    setSupplierEmail('');
    setSerialTracked(false);
    setBatchTracked(false);
    setWarrantyPeriodMonths('');
    setWarrantyStartRule('DELIVERY_DATE');
    setTaxPercent('');
    setIsItemModalOpen(true);
  };

  const openEditItemModal = (item: ItemMaster) => {
    setFormId(item.id);
    setItemName(item.itemName);
    setSku(item.sku);
    setBarcode(item.barcode);
    setCostPrice(item.costPrice.toString());
    setSellingPrice(item.sellingPrice.toString());
    setMoq(item.moq ? item.moq.toString() : '1');
    setStatus(item.status);
    setDescription(item.description || '');
    setPublishToStore(item.publishToStore || false);
    setStoreDescription(item.storeDescription || '');
    setStoreImages(item.storeImages || []);
    setStoreImageError('');
    setCategoryId(item.categoryId || '');
    setUomId(item.uomId || '');
    setPrimaryVendorId(item.vendorId || '');
    setPrimaryVendorName(item.vendorName || '');
    setAdditionalVendors([]);
    setPricingMode('price');
    setMarginInput('');
    setMarkupInput('');

    if (item.attributes && typeof item.attributes === 'object' && Object.keys(item.attributes).length > 0) {
      setAttrPairs(Object.entries(item.attributes).map(([key, value]) => ({ key, value: String(value) })));
    } else {
      setAttrPairs([{ key: 'IP Rating', value: 'IP65' }]);
    }

    setGovernanceError('');
    setItemErrors({});
    setManufacturerCode(item.manufacturerCode || '');
    setSupplierItemCode(item.supplierItemCode || '');
    setSupplierEmail(item.supplierEmail || '');
    setSerialTracked(item.serialTracked || false);
    setBatchTracked(item.batchTracked || false);
    setWarrantyPeriodMonths(item.warrantyPeriodMonths !== undefined ? item.warrantyPeriodMonths.toString() : '');
    setWarrantyStartRule(item.warrantyStartRule || 'DELIVERY_DATE');
    setTaxPercent(item.taxPercent !== undefined ? item.taxPercent.toString() : '');
    setIsItemModalOpen(true);
  };

  const MAX_STORE_IMAGE_MB = 3;
  const handleStoreImageSelect = (file: File | null) => {
    setStoreImageError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStoreImageError('Only image files (PNG, JPG, WEBP) are accepted.');
      return;
    }
    if (file.size > MAX_STORE_IMAGE_MB * 1024 * 1024) {
      setStoreImageError(`Image exceeds the ${MAX_STORE_IMAGE_MB}MB limit.`);
      return;
    }
    if (storeImages.length >= 4) {
      setStoreImageError('A maximum of 4 store images is supported per item.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setStoreImages((prev) => [...prev, reader.result as string]);
    };
    reader.onerror = () => setStoreImageError('Failed to read the selected image.');
    reader.readAsDataURL(file);
  };

  // Same rules as /api/mdm/items — the server re-checks everything.
  const validateItemForm = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    const set = (k: string, msg: string | null) => { if (msg && !errs[k]) errs[k] = msg; };
    const name = cleanText(itemName);
    set('itemName', textError(name, 'Item Name', { min: 2, max: 200 }));
    if (!formId && sku.trim() && !SKU_RE.test(sku.trim())) set('sku', 'SKU must be 2-50 characters: letters, numbers, dot, dash, slash or underscore.');
    const original = formId ? items.find((i) => i.id === formId) : null;
    if (barcode.trim() && barcode.trim() !== original?.barcode && !BARCODE_RE.test(barcode.trim())) set('barcode', 'Barcode must be 8-14 digits (e.g. a 13-digit EAN).');
    if (!primaryVendorId) set('primaryVendorId', 'Every item must be allocated to a Primary Vendor.');
    set('costPrice', priceError(costPrice, 'Cost Price'));
    set('sellingPrice', priceError(sellingPrice, 'Selling Price'));
    if (!errs.costPrice && !errs.sellingPrice && Number(sellingPrice) < Number(costPrice)) set('sellingPrice', 'Selling price cannot be lower than cost price.');
    set('moq', intError(moq || '1', 'MOQ', 1, 1_000_000));
    additionalVendors.forEach((v, idx) => {
      if (!v.vendorName && !v.costPrice.trim()) return; // untouched row — ignored on save
      if (!v.vendorName) set(`addVendor${idx}`, 'Select a vendor.');
      else set(`addVendor${idx}`, priceError(v.costPrice, 'Cost Price'));
    });
    attrPairs.forEach((p) => {
      if (!p.key.trim() && !p.value.trim()) return;
      if (!p.key.trim() || !p.value.trim()) set('attributes', 'Each spec needs both a name and a value.');
      else set('attributes', textError(cleanText(p.key), 'Spec name', { max: 60 }) || textError(cleanText(p.value), 'Spec value', { max: 200 }));
    });
    for (const [k, v, label] of [['manufacturerCode', manufacturerCode, 'Manufacturer Item Code'], ['supplierItemCode', supplierItemCode, 'Supplier Item Code']] as const) {
      const c = cleanText(v);
      if (c) set(k, textError(c, label, { required: false, max: 64 }) || (CODE_RE.test(c) ? null : `${label} can only contain letters, numbers, spaces, dot, dash, slash or underscore.`));
    }
    set('supplierEmail', emailError(supplierEmail.trim(), { required: false }));
    if (taxPercent.trim()) set('taxPercent', moneyError(taxPercent, 'Tax %', 0, 100));
    if (warrantyPeriodMonths.trim()) set('warrantyPeriodMonths', intError(warrantyPeriodMonths, 'Warranty Period', 0, 120));
    set('description', textError(description.trim(), 'Description', { required: false, max: 2000 }));
    set('storeDescription', textError(storeDescription.trim(), 'Store Description', { required: publishToStore, max: 5000 }));
    if (publishToStore && storeImages.length === 0) set('storeImages', 'At least one product image is required to list this item on the public store.');
    return errs;
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setGovernanceError('');

    const errs = validateItemForm();
    setItemErrors(errs);
    if (Object.keys(errs).length > 0) {
      setGovernanceError('Please fix the highlighted fields.');
      return;
    }

    setSubmitting(true);

    const attributesObj: Record<string, string> = {};
    attrPairs.forEach((pair) => {
      if (pair.key.trim() && pair.value.trim()) {
        attributesObj[pair.key.trim()] = pair.value.trim();
      }
    });

    const payload = {
      id: formId,
      itemName: cleanText(itemName),
      sku: sku.trim(),
      barcode: barcode.trim(),
      costPrice: costPrice.trim(),
      sellingPrice: sellingPrice.trim(),
      moq: moq || '1',
      status,
      description: description.trim(),
      publishToStore,
      storeDescription: storeDescription.trim(),
      storeImages,
      categoryId,
      uomId,
      attributes: attributesObj,
      vendorId: primaryVendorId,
      primaryVendorName,
      additionalVendors: additionalVendors
        .filter((v) => v.vendorName.trim() && v.costPrice.trim())
        .map((v) => ({ vendorName: v.vendorName, costPrice: v.costPrice })),
      manufacturerCode: manufacturerCode.trim() || undefined,
      supplierItemCode: supplierItemCode.trim() || undefined,
      supplierEmail: supplierEmail.trim() || undefined,
      serialTracked,
      batchTracked,
      warrantyPeriodMonths: warrantyPeriodMonths ? Number(warrantyPeriodMonths) : undefined,
      warrantyStartRule,
      taxPercent: taxPercent ? Number(taxPercent) : undefined,
    };

    try {
      const res = await fetch('/api/mdm/items', {
        method: formId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setGovernanceError(data.error || 'Data Governance Violation.');
        return;
      }

      setToast({
        message: formId ? 'Item Master record updated successfully.' : 'New Item Master registered successfully.',
        type: 'success',
      });
      setIsItemModalOpen(false);
      fetchInitialData();
    } catch (e) {
      setGovernanceError('Data Governance error submitting request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!confirm('Are you sure you want to delete this Item Master record?')) return;
    try {
      const res = await fetch(`/api/mdm/items?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      setToast({ message: 'Item Master record deleted.', type: 'info' });
      fetchInitialData();
    } catch (e) {
      setToast({ message: 'Failed to delete Item Master.', type: 'error' });
    }
  };

  // Field errors for the small Category / UOM modals. Returns true when all valid.
  const checkMdmFields = (checks: Record<string, string | null>) => {
    const errs: Record<string, string> = {};
    Object.entries(checks).forEach(([k, v]) => { if (v) errs[k] = v; });
    setMdmErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkMdmFields({ catName: textError(cleanText(catName), 'Category Name', { min: 2, max: 80 }) })) return;
    try {
      const res = await fetch('/api/mdm/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanText(catName), parentId: catParentId || null }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      setToast({ message: 'New Category created successfully.', type: 'success' });
      setIsCatModalOpen(false);
      setCatName('');
      setCatParentId('');
      fetchInitialData();
    } catch (e: any) {
      setToast({ message: e?.message || 'Failed to create Category.', type: 'error' });
    }
  };

  const handleEditCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkMdmFields({ editCatName: textError(cleanText(editCatName), 'Category Name', { min: 2, max: 80 }) })) return;
    try {
      const res = await fetch('/api/mdm/categories', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editCatId, name: cleanText(editCatName) }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      setToast({ message: 'Category updated successfully.', type: 'success' });
      setIsEditCatModalOpen(false);
      setEditCatId('');
      setEditCatName('');
      fetchInitialData();
    } catch (e: any) {
      setToast({ message: e?.message || 'Failed to update Category.', type: 'error' });
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm('Are you sure you want to delete this Category?')) return;
    try {
      const res = await fetch(`/api/mdm/categories?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      setToast({ message: 'Category deleted.', type: 'info' });
      fetchInitialData();
    } catch (e) {
      setToast({ message: 'Failed to delete Category.', type: 'error' });
    }
  };

  const handleCreateUOM = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = uomCode.trim().toUpperCase();
    if (!checkMdmFields({
      uomCode: !code ? 'UOM Code is required.' : /^[A-Z0-9]{1,10}$/.test(code) ? null : 'UOM Code must be 1-10 letters or numbers (e.g. BOX).',
      uomName: textError(cleanText(uomName), 'UOM Name', { max: 60 }),
      uomDesc: textError(cleanText(uomDesc), 'Description', { required: false, max: 200 }),
    })) return;
    try {
      const res = await fetch('/api/mdm/uom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, name: cleanText(uomName), description: cleanText(uomDesc) }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      setToast({ message: 'Unit of Measure registered successfully.', type: 'success' });
      setIsUomModalOpen(false);
      setUomCode('');
      setUomName('');
      setUomDesc('');
      fetchInitialData();
    } catch (e: any) {
      setToast({ message: e?.message || 'Failed to register UOM.', type: 'error' });
    }
  };

  const handleEditUOM = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkMdmFields({
      editUomName: textError(cleanText(editUomName), 'UOM Name', { max: 60 }),
      editUomDesc: textError(cleanText(editUomDesc), 'Description', { required: false, max: 200 }),
    })) return;
    try {
      const res = await fetch('/api/mdm/uom', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editUomId, name: cleanText(editUomName), description: cleanText(editUomDesc) }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      setToast({ message: 'UOM updated successfully.', type: 'success' });
      setIsEditUomModalOpen(false);
      setEditUomId('');
      setEditUomName('');
      setEditUomDesc('');
      fetchInitialData();
    } catch (e: any) {
      setToast({ message: e?.message || 'Failed to update UOM.', type: 'error' });
    }
  };

  const handleDeleteUOM = async (id: string) => {
    if (!confirm('Are you sure you want to delete this UOM?')) return;
    try {
      const res = await fetch(`/api/mdm/uom?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      setToast({ message: 'UOM deleted.', type: 'info' });
      fetchInitialData();
    } catch (e) {
      setToast({ message: 'Failed to delete UOM. System UOMs cannot be deleted.', type: 'error' });
    }
  };

  const handleCsvSelect = async (file: File | null) => {
    if (!file) return;
    try {
      // Parse the CSV in the browser and send rows as JSON — the import API validates
      // every row again and rejects the whole file on the first bad row.
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows: Record<string, string>[] = sheet ? XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false }) : [];
      if (rows.length === 0) throw new Error('The file has no data rows.');
      if (rows.length > 1000) throw new Error('A single import is capped at 1000 rows. Split the file and import in batches.');
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const name = cleanText(r.itemName || r.name || r.item_name);
        if (!name && Object.values(r).every((v) => !String(v).trim())) continue;
        const err =
          textError(name, 'itemName', { min: 2, max: 200 }) ||
          (r.sku && !SKU_RE.test(String(r.sku).trim()) ? 'sku must be 2-50 letters, numbers, dot, dash, slash or underscore.' : null) ||
          (r.barcode && !BARCODE_RE.test(String(r.barcode).trim()) ? 'barcode must be 8-14 digits.' : null) ||
          (String(r.costPrice ?? '').trim() ? priceError(r.costPrice, 'costPrice') : null) ||
          (String(r.sellingPrice ?? '').trim() ? priceError(r.sellingPrice, 'sellingPrice') : null);
        if (err) throw new Error(`Row ${i + 1}: ${err}`);
      }
      const res = await fetch('/api/mdm/items/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: rows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setToast({ message: `Bulk CSV Import complete! Processed ${data.importedCount} items.`, type: 'success' });
      setIsCsvModalOpen(false);
      fetchInitialData();
    } catch (e: any) {
      setToast({ message: e.message || 'CSV Import failed.', type: 'error' });
    }
  };

  // Multi-Attribute & Flexible Spec Filtering Logic
  const filteredItems = items.filter((item) => {
    const matchesSearch =
      search === '' ||
      item.itemName.toLowerCase().includes(search.toLowerCase()) ||
      item.sku.toLowerCase().includes(search.toLowerCase()) ||
      item.barcode.toLowerCase().includes(search.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(search.toLowerCase()));

    const matchesCategory =
      categoryFilter === '' ||
      item.categoryId === categoryFilter ||
      (item.categoryName && item.categoryName.toLowerCase() === categoryFilter.toLowerCase());

    const matchesUom =
      uomFilter === '' || item.uomId === uomFilter || (item.uomCode && item.uomCode.toUpperCase() === uomFilter.toUpperCase());

    const matchesStatus = statusFilter === '' || item.status === statusFilter;

    const minP = parseFloat(minPrice);
    const matchesMinPrice = isNaN(minP) || item.sellingPrice >= minP;

    const maxP = parseFloat(maxPrice);
    const matchesMaxPrice = isNaN(maxP) || item.sellingPrice <= maxP;

    let matchesAttr = true;
    if (attrFilterKey || attrFilterVal) {
      if (!item.attributes) {
        matchesAttr = false;
      } else if (attrFilterKey && attrFilterVal) {
        const val = item.attributes[attrFilterKey];
        matchesAttr = Boolean(val && val.toLowerCase().includes(attrFilterVal.toLowerCase().trim()));
      } else if (attrFilterKey && !attrFilterVal) {
        matchesAttr = Boolean(item.attributes[attrFilterKey]);
      } else if (!attrFilterKey && attrFilterVal) {
        const query = attrFilterVal.toLowerCase().trim();
        matchesAttr = Object.values(item.attributes).some((v) => v.toLowerCase().includes(query));
      }
    }

    return matchesSearch && matchesCategory && matchesUom && matchesStatus && matchesMinPrice && matchesMaxPrice && matchesAttr;
  });

  // Extract unique attribute keys present across all items for dropdown selector
  const allAttrKeys = Array.from(
    new Set(
      items.flatMap((item) => (item.attributes ? Object.keys(item.attributes) : []))
    )
  );

  // Clean, High-Readability Table Columns Setup
  const itemColumns: Column<ItemMaster>[] = [
    {
      header: 'Item',
      accessorKey: 'itemName',
      cell: (item) => (
        <div className="space-y-1.5 py-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold text-slate-900 text-sm">{item.itemName}</span>
            {item.publishToStore && (
              <Badge variant="teal" className="normal-case tracking-normal font-semibold">
                <Store className="w-3 h-3" /> Online Store
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-mono text-xs font-bold border px-2 py-0.5 rounded-md" style={{ color: '#4C3AE3', background: '#EEF0FE', borderColor: '#D9D4FB' }} title="LogiQ-On internal SKU">
              LogiQ: {item.sku}
            </span>
            {item.supplierItemCode ? (
              <span className="font-mono text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md" title="Supplier's catalog code — used on PO emails">
                Supplier: {item.supplierItemCode}
              </span>
            ) : item.vendorId ? (
              <span className="font-mono text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md" title="Supplier item code not set — PO email will show 'Not configured'">
                ⚠ Supplier code not set
              </span>
            ) : null}
            {item.barcode && <span className="font-mono text-[11px] text-slate-500">EAN: {item.barcode}</span>}
          </div>
        </div>
      ),
    },
    {
      header: 'Category',
      accessorKey: 'categoryName',
      cell: (item) => (
        <span className="inline-block max-w-[180px] truncate align-middle whitespace-nowrap text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg">
          {item.categoryName || 'General Hardware'}
        </span>
      ),
    },
    {
      header: 'UOM',
      accessorKey: 'uomCode',
      cell: (item) => (
        <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 border border-slate-300 px-2 py-1 rounded">
          {item.uomCode || 'PCS'}
        </span>
      ),
    },
    {
      header: 'Pricing & Margin',
      accessorKey: 'sellingPrice',
      cell: (item) => {
        const margin = item.sellingPrice > 0 ? (((item.sellingPrice - item.costPrice) / item.sellingPrice) * 100).toFixed(1) : '0';
        return (
          <div className="space-y-0.5 text-xs font-mono">
            <div className="font-bold text-slate-900">${Number(item.sellingPrice).toFixed(2)}</div>
            <div className="text-[10px] text-slate-500">Cost: ${Number(item.costPrice).toFixed(2)}</div>
            <div className="text-[10px] font-bold" style={{ color: '#4C3AE3' }}>Margin: {margin}%</div>
          </div>
        );
      },
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (item) => (
        <Badge
          variant={
            item.status === 'ACTIVE'
              ? 'success'
              : item.status === 'DRAFT'
              ? 'warning'
              : 'neutral'
          }
        >
          {item.status}
        </Badge>
      ),
    },
    {
      header: 'Actions',
      accessorKey: 'id',
      cell: (item) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSelectedItem(item);
              setIsDetailModalOpen(true);
            }}
            leftIcon={<Eye className="w-3.5 h-3.5" />}
          >
            Barcode & Details
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openEditItemModal(item)}
            leftIcon={<Edit2 className="w-3.5 h-3.5" style={{ color: '#4C3AE3' }} />}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleDeleteItem(item.id)}
            leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-600" />}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-8 font-sans">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Light Header Banner (Matching Vendor & User Directory UI Style) */}
      <div className="p-8 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="p-3.5 rounded-2xl shrink-0" style={{ background: '#EEF0FE', border: '1px solid #D9D4FB' }}>
            <Package className="w-8 h-8" style={{ color: '#4C3AE3' }} />
          </div>
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full text-[11px] font-bold font-mono" style={{ background: '#EEF0FE', color: '#4C3AE3', border: '1px solid #D9D4FB' }}>
              <Layers className="w-3.5 h-3.5" style={{ color: '#4C3AE3' }} />
              ITEM CATALOG
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              Item Master Data
            </h1>
            <p className="text-xs text-slate-500 font-mono">
              SKU and barcode registry with pricing and specifications
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Button variant="outline" onClick={() => setIsCsvModalOpen(true)} className="font-bold" style={{ borderColor: '#D9D4FB', color: '#4C3AE3' }} leftIcon={<Upload className="w-4 h-4 shrink-0" style={{ color: '#4C3AE3' }} />}>
            Bulk CSV Import
          </Button>
          <Button onClick={openNewItemModal} className="text-white font-bold shadow-md" style={{ background: '#4C3AE3', border: '1px solid #3D2DC9' }} leftIcon={<Plus className="w-4 h-4 shrink-0 text-white" />}>
            Create Item Master
          </Button>
        </div>
      </div>

      {/* TOP NAVIGATION TABS */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto">
        <button
          onClick={() => setActiveTab('ITEMS')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-bold transition-all border-b-2 shrink-0 whitespace-nowrap ${
            activeTab === 'ITEMS'
              ? 'border-[#4C3AE3] text-[#4C3AE3] bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Package className="w-4 h-4" />
          Item Master Catalog ({items.length})
        </button>

        <button
          onClick={() => setActiveTab('CATEGORIES')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-bold transition-all border-b-2 shrink-0 whitespace-nowrap ${
            activeTab === 'CATEGORIES'
              ? 'border-[#4C3AE3] text-[#4C3AE3] bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <FolderTree className="w-4 h-4" />
          Categories ({categories.length})
        </button>

        <button
          onClick={() => setActiveTab('UOM')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-bold transition-all border-b-2 shrink-0 whitespace-nowrap ${
            activeTab === 'UOM'
              ? 'border-[#4C3AE3] text-[#4C3AE3] bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Ruler className="w-4 h-4" />
          Unit of Measure (UOM) ({uoms.length})
        </button>
      </div>

      {/* TAB 1: ITEM MASTER CATALOG */}
      {activeTab === 'ITEMS' && (
        <div className="space-y-6">
          {/* USER-FRIENDLY INTUITIVE FILTER CARD */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4 font-sans">
            {/* ROW 1: SEARCH BAR + CATEGORY + UOM + LIFECYCLE STATUS DROPDOWNS */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Search Name, SKU, Barcode..."
                  maxLength={100}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#4C3AE3] text-slate-900"
                />
              </div>

              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                options={[
                  { value: '', label: 'All Categories' },
                  ...categories.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />

              <Select
                value={uomFilter}
                onChange={(e) => setUomFilter(e.target.value)}
                options={[
                  { value: '', label: 'All UOMs' },
                  ...uoms.map((u) => ({ value: u.code, label: `${u.code} - ${u.name}` })),
                ]}
              />

              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: '', label: 'All Lifecycle Statuses' },
                  { value: 'ACTIVE', label: 'ACTIVE' },
                  { value: 'DRAFT', label: 'DRAFT' },
                  { value: 'DISCONTINUED', label: 'DISCONTINUED' },
                ]}
              />
            </div>

            {/* ROW 2: PRICE RANGE + TECHNICAL SPECIFICATION FILTER */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                {/* Price Range Filter */}
                <div className="flex items-center gap-2">
                  <span className="font-bold flex items-center gap-1" style={{ color: '#4C3AE3' }}>
                    <DollarSign className="w-3.5 h-3.5" /> Price Range ($):
                  </span>
                  <input
                    type="number"
                    placeholder="Min $"
                    min="0"
                    step="0.01"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#4C3AE3]"
                  />
                  <span className="text-slate-400">-</span>
                  <input
                    type="number"
                    placeholder="Max $"
                    min="0"
                    step="0.01"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#4C3AE3]"
                  />
                </div>

                <div className="hidden sm:block h-4 w-px bg-slate-200 mx-1" />

                {/* Technical Specification Filter */}
                <div className="flex items-center gap-2">
                  <span className="font-bold flex items-center gap-1" style={{ color: '#4C3AE3' }}>
                    <Tag className="w-3.5 h-3.5" /> Spec Filter:
                  </span>
                  <select
                    value={attrFilterKey}
                    onChange={(e) => setAttrFilterKey(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#4C3AE3] font-semibold"
                  >
                    <option value="">Select Spec Key</option>
                    {allAttrKeys.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Spec Value (e.g. IP65)"
                    maxLength={100}
                    value={attrFilterVal}
                    onChange={(e) => setAttrFilterVal(e.target.value)}
                    className="w-36 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#4C3AE3]"
                  />
                </div>
              </div>

              {(search || categoryFilter || uomFilter || statusFilter || minPrice || maxPrice || attrFilterKey || attrFilterVal) && (
                <button
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('');
                    setUomFilter('');
                    setStatusFilter('');
                    setMinPrice('');
                    setMaxPrice('');
                    setAttrFilterKey('');
                    setAttrFilterVal('');
                  }}
                  className="text-xs text-rose-600 font-bold hover:underline ml-auto"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          {/* TABLE CONTAINER */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4 font-sans">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-slate-500">
                Showing {filteredItems.length} of {items.length} Master Item Records
              </span>
              <Button size="sm" variant="ghost" onClick={fetchInitialData} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
                Refresh Catalog
              </Button>
            </div>

            <DataTable
              data={filteredItems}
              columns={itemColumns}
              isLoading={loading}
              showSearch={false}
              emptyMessage="No Item Master records match your search filter criteria."
            />
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORY TAXONOMY TREE */}
      {activeTab === 'CATEGORIES' && (
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Categories</h2>
              <p className="text-xs text-slate-500 font-mono">Manage category hierarchy for the item catalog</p>
            </div>
            <Button onClick={() => setIsCatModalOpen(true)} className="text-white font-bold shadow-md" style={{ background: '#4C3AE3', border: '1px solid #3D2DC9' }} leftIcon={<Plus className="w-4 h-4 shrink-0 text-white" />}>
              Add New Category
            </Button>
          </div>

          <CategoryTree categories={categories} />

          {/* Category Management List */}
          <div className="mt-8 pt-6 border-t border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Category Management</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {categories.map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div className="text-sm font-semibold text-slate-800">{c.name}</div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditCatId(c.id);
                        setEditCatName(c.name);
                        setIsEditCatModalOpen(true);
                      }}
                    >
                      <Edit2 className="w-3.5 h-3.5" style={{ color: '#4C3AE3' }} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteCategory(c.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: UNIT OF MEASURE (UOM) SETUP */}
      {activeTab === 'UOM' && (
        <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">System Units of Measure (UOM) Setup</h2>
              <p className="text-xs text-slate-500 font-mono">Standard 3PL Logistics Inventory Units</p>
            </div>
            <Button onClick={() => setIsUomModalOpen(true)} className="text-white font-bold shadow-md" style={{ background: '#4C3AE3', border: '1px solid #3D2DC9' }} leftIcon={<Plus className="w-4 h-4 shrink-0 text-white" />}>
              Register New UOM
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {uoms.map((u) => (
              <div key={u.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-mono font-extrabold px-2.5 py-0.5 rounded border" style={{ color: '#4C3AE3', background: '#EEF0FE', borderColor: '#D9D4FB' }}>
                    {u.code}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="p-1 h-auto"
                      onClick={() => {
                        setEditUomId(u.id);
                        setEditUomName(u.name);
                        setEditUomDesc(u.description || '');
                        setIsEditUomModalOpen(true);
                      }}
                    >
                      <Edit2 className="w-3.5 h-3.5" style={{ color: '#4C3AE3' }} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="p-1 h-auto"
                      onClick={() => handleDeleteUOM(u.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    </Button>
                  </div>
                </div>
                <div className="text-sm font-bold text-slate-900">{u.name}</div>
                {u.description && <div className="text-xs text-slate-500">{u.description}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL 1: CREATE / EDIT ITEM MASTER (SPACIOUS & STRUCTURED IN 5 CARDS) */}
      <Modal
        isOpen={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        title={formId ? 'Edit Item Master Record' : 'Create New Item Master Record'}
        subtitle="Enforces Data Governance Rules, Price Sanity & Unique SKU/Barcode Locks"
        maxWidth="4xl"
      >
        <div className="space-y-6 text-xs font-sans max-w-4xl">
          {governanceError && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{governanceError}</span>
            </div>
          )}

          <form onSubmit={handleSaveItem} className="space-y-6">
            {/* SECTION 1: ITEM IDENTIFICATION & NAME */}
            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-4">
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <Package className="w-4 h-4" style={{ color: '#4C3AE3' }} />
                <span>1. Basic Identification & Codes</span>
              </div>

              <Input
                label="Item Master Name"
                required
                maxLength={200}
                error={itemErrors.itemName}
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Industrial Barcode Scanner 2D"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {formId ? (
                  <Input
                    label="SKU Code"
                    value={sku}
                    readOnly
                    disabled
                    className="bg-slate-50 cursor-not-allowed text-slate-500"
                    helperText="Immutable once created"
                  />
                ) : (
                  <Input
                    label="SKU Code (leave blank to auto-generate)"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="e.g. LQ-SCN-900"
                    maxLength={50}
                    error={itemErrors.sku}
                    helperText="Optional — enter your own code, or leave blank and one will be assigned on save"
                  />
                )}
                <Input
                  label="Barcode EAN-13 (Leave blank to auto-generate)"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="e.g. 9312345678901"
                  inputMode="numeric"
                  maxLength={14}
                  error={itemErrors.barcode}
                  helperText="GS1 compliant 13-digit barcode"
                />
              </div>
            </div>

            {/* SECTION 2: SYSTEM TAXONOMY & UOM */}
            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-4">
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <FolderTree className="w-4 h-4" style={{ color: '#4C3AE3' }} />
                <span>2. System Taxonomy & Unit of Measure</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Taxonomy Category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  options={[
                    { value: '', label: 'Select Category' },
                    ...categories.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                />
                <Select
                  label="Unit of Measure (UOM)"
                  value={uomId}
                  onChange={(e) => setUomId(e.target.value)}
                  options={[
                    { value: '', label: 'Select UOM' },
                    ...uoms.map((u) => ({ value: u.id, label: `${u.code} - ${u.name}` })),
                  ]}
                />
              </div>
            </div>

            {/* SECTION 3: VENDOR ALLOCATION & PRICING ENGINE */}
            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-4">
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <DollarSign className="w-4 h-4" style={{ color: '#4C3AE3' }} />
                <span>3. Vendor Allocation & Pricing Engine</span>
              </div>
              <p className="text-[11px] text-slate-500 -mt-2">
                Every item must be supplied by a registered vendor — the primary vendor's cost is the Cost Price entered here. Additional vendors can supply the same item at their own cost.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Primary Vendor *"
                  value={primaryVendorId}
                  onChange={(e) => {
                    const vendor = registeredVendors.find((v) => v.id === e.target.value);
                    setPrimaryVendorId(e.target.value);
                    setPrimaryVendorName(vendor?.companyName || '');
                    if (vendor?.poEmail) setSupplierEmail(vendor.poEmail);
                  }}
                  options={[
                    { value: '', label: '-- Select registered vendor --' },
                    ...registeredVendors.map((v) => ({ value: v.id, label: v.companyName })),
                  ]}
                  required
                  error={itemErrors.primaryVendorId}
                />
                <Input
                  label="Cost Price ($ AUD)"
                  type="number"
                  step="0.01"
                  min="0"
                  max="1000000"
                  required
                  error={itemErrors.costPrice}
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="120.00"
                  helperText="This is the Primary Vendor's cost for this item"
                />
              </div>

              {additionalVendors.length > 0 && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700">Additional Vendors</label>
                  {additionalVendors.map((row, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex-1">
                          <Select
                            value={row.vendorName}
                            onChange={(e) => {
                              const updated = [...additionalVendors];
                              updated[idx] = { ...updated[idx], vendorName: e.target.value };
                              setAdditionalVendors(updated);
                            }}
                            options={[
                              { value: '', label: '-- Select vendor --' },
                              ...registeredVendors.filter((v) => v.id !== primaryVendorId).map((v) => ({ value: v.companyName, label: v.companyName })),
                            ]}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setAdditionalVendors(additionalVendors.filter((_, i) => i !== idx))}
                          className="shrink-0 p-2 text-rose-400 hover:text-rose-600"
                          aria-label="Remove vendor"
                        >
                          ✕
                        </button>
                      </div>
                      <Input
                        label="Cost Price ($ AUD) for this vendor"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        error={itemErrors[`addVendor${idx}`]}
                        value={row.costPrice}
                        onChange={(e) => {
                          const updated = [...additionalVendors];
                          updated[idx] = { ...updated[idx], costPrice: e.target.value };
                          setAdditionalVendors(updated);
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setAdditionalVendors([...additionalVendors, { vendorName: '', costPrice: '' }])}
                className="text-[11px] font-bold hover:underline"
                style={{ color: '#4C3AE3' }}
              >
                + Add Another Vendor
              </button>

              <div className="pt-2 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">Retail Selling Price ($ AUD) *</label>
                  <div className="flex rounded-lg border border-slate-200 overflow-hidden text-[11px] font-bold">
                    {(['price', 'margin', 'markup'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPricingMode(mode)}
                        className={`px-2.5 py-1 transition-colors ${pricingMode === mode ? 'text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                        style={pricingMode === mode ? { background: '#4C3AE3' } : undefined}
                      >
                        {mode === 'price' ? 'Enter Price' : mode === 'margin' ? 'By Margin %' : 'By Markup %'}
                      </button>
                    ))}
                  </div>
                </div>

                {pricingMode === 'price' && (
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1000000"
                    required
                    error={itemErrors.sellingPrice}
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    placeholder="249.99"
                  />
                )}

                {pricingMode === 'margin' && (
                  <div className="space-y-2">
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="99.9"
                      error={itemErrors.sellingPrice}
                      value={marginInput}
                      onChange={(e) => {
                        const m = parseFloat(e.target.value);
                        setMarginInput(e.target.value);
                        const cost = parseFloat(costPrice || '0');
                        if (!isNaN(m) && m > 0 && m < 100 && cost > 0) {
                          setSellingPrice((cost / (1 - m / 100)).toFixed(2));
                        }
                      }}
                      placeholder="e.g. 40 for 40% margin"
                      helperText="Selling Price = Cost ÷ (1 − Margin%)"
                    />
                    {sellingPrice && <p className="text-xs font-semibold text-slate-700">→ Selling Price: <span style={{ color: '#4C3AE3' }}>${parseFloat(sellingPrice).toFixed(2)}</span></p>}
                  </div>
                )}

                {pricingMode === 'markup' && (
                  <div className="space-y-2">
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      error={itemErrors.sellingPrice}
                      value={markupInput}
                      onChange={(e) => {
                        const mu = parseFloat(e.target.value);
                        setMarkupInput(e.target.value);
                        const cost = parseFloat(costPrice || '0');
                        if (!isNaN(mu) && mu >= 0 && cost > 0) {
                          setSellingPrice((cost * (1 + mu / 100)).toFixed(2));
                        }
                      }}
                      placeholder="e.g. 67 for 67% markup"
                      helperText="Selling Price = Cost × (1 + Markup%)"
                    />
                    {sellingPrice && <p className="text-xs font-semibold text-slate-700">→ Selling Price: <span style={{ color: '#4C3AE3' }}>${parseFloat(sellingPrice).toFixed(2)}</span></p>}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Minimum Order Qty (MOQ)"
                  type="number"
                  min="1"
                  max="1000000"
                  step="1"
                  error={itemErrors.moq}
                  value={moq}
                  onChange={(e) => setMoq(e.target.value)}
                  placeholder="1"
                  helperText="Default: 1 unit"
                />
                <Select
                  label="Item Status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  options={[
                    { value: 'ACTIVE', label: 'ACTIVE' },
                    { value: 'DRAFT', label: 'DRAFT' },
                    { value: 'DISCONTINUED', label: 'DISCONTINUED' },
                  ]}
                />
              </div>

              {/* Live Margin & Markup Calculation Bar */}
              {parseFloat(sellingPrice || '0') > 0 && parseFloat(costPrice || '0') > 0 && (
                <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-600 font-bold">Auto Margin & Markup Metrics:</span>
                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 rounded-lg bg-violet-100 text-violet-800 font-bold">
                      Margin: {(((parseFloat(sellingPrice) - parseFloat(costPrice)) / parseFloat(sellingPrice)) * 100).toFixed(1)}%
                    </span>
                    <span className="px-2.5 py-1 rounded-lg font-bold" style={{ background: '#dbeafe', color: '#4C3AE3' }}>
                      Markup: {(((parseFloat(sellingPrice) - parseFloat(costPrice)) / parseFloat(costPrice)) * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 4: TECHNICAL SPECIFICATIONS & DYNAMIC ATTRIBUTES */}
            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Tag className="w-4 h-4" style={{ color: '#4C3AE3' }} />
                  <span>4. Technical Specifications & Dynamic Key-Value Attributes</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttrPairs([...attrPairs, { key: '', value: '' }])}
                  className="text-xs font-bold hover:underline"
                  style={{ color: '#4C3AE3' }}
                >
                  + Add Spec Pair
                </button>
              </div>

              {attrPairs.map((pair, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Spec Name (e.g. IP Rating)"
                    maxLength={60}
                    value={pair.key}
                    onChange={(e) => {
                      const updated = [...attrPairs];
                      updated[idx].key = e.target.value;
                      setAttrPairs(updated);
                    }}
                    className="w-1/2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-[#4C3AE3]"
                  />
                  <input
                    type="text"
                    placeholder="Spec Value (e.g. IP65)"
                    maxLength={200}
                    value={pair.value}
                    onChange={(e) => {
                      const updated = [...attrPairs];
                      updated[idx].value = e.target.value;
                      setAttrPairs(updated);
                    }}
                    className="w-1/2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-[#4C3AE3]"
                  />
                  {attrPairs.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setAttrPairs(attrPairs.filter((_, i) => i !== idx))}
                      className="p-2 text-rose-500 hover:text-rose-700 font-bold"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
              {itemErrors.attributes && <p className="text-[11px] text-rose-600 font-semibold">{itemErrors.attributes}</p>}
            </div>

            {/* SECTION 5: SUPPLY CHAIN & WARRANTY */}
            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-4">
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <Shield className="w-4 h-4" style={{ color: '#4C3AE3' }} />
                <span>5. Supply Chain Codes & Warranty</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input label="Manufacturer Item Code" value={manufacturerCode} onChange={(e) => setManufacturerCode(e.target.value)} placeholder="e.g. MFG-00123" maxLength={64} error={itemErrors.manufacturerCode} />
                <Input label="Supplier Item Code" value={supplierItemCode} onChange={(e) => setSupplierItemCode(e.target.value)} placeholder="e.g. SUP-ABC-7" maxLength={64} error={itemErrors.supplierItemCode} />
                <Input label="Supplier Email (PO delivery)" type="email" value={supplierEmail} onChange={(e) => setSupplierEmail(e.target.value)} placeholder="orders@supplier.com" maxLength={254} error={itemErrors.supplierEmail} helperText="Auto-filled from vendor record — editable if different" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input label="Tax %" type="number" min="0" max="100" step="0.01" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} placeholder="10" error={itemErrors.taxPercent} helperText="e.g. 10 for 10% GST" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input label="Warranty Period (months)" type="number" min="0" max="120" step="1" error={itemErrors.warrantyPeriodMonths} value={warrantyPeriodMonths} onChange={(e) => setWarrantyPeriodMonths(e.target.value)} placeholder="12" />
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Warranty Start Rule</label>
                  <select value={warrantyStartRule} onChange={(e) => setWarrantyStartRule(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#4C3AE3]">
                    <option value="DELIVERY_DATE">Delivery Date</option>
                    <option value="INVOICE_DATE">Supplier Invoice Date</option>
                    <option value="INSTALLATION_DATE">Installation / Commissioning Date</option>
                  </select>
                </div>
                <div className="flex flex-col gap-3 pt-5">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={serialTracked} onChange={(e) => setSerialTracked(e.target.checked)} className="w-4 h-4 rounded" style={{ accentColor: '#4C3AE3' }} />
                    <span className="text-sm font-semibold text-slate-700">Serial Number Tracking</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={batchTracked} onChange={(e) => setBatchTracked(e.target.checked)} className="w-4 h-4 rounded" style={{ accentColor: '#4C3AE3' }} />
                    <span className="text-sm font-semibold text-slate-700">Batch Number Tracking</span>
                  </label>
                </div>
              </div>
            </div>

            {/* SECTION 6: DESCRIPTION */}
            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-2">
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                6. Product Description & Packaging Notes
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                maxLength={2000}
                className={`w-full p-3 text-xs bg-white border rounded-xl focus:outline-none focus:border-[#4C3AE3] text-slate-900 ${itemErrors.description ? 'border-rose-400' : 'border-slate-200'}`}
                placeholder="Enter technical details, dimensions, weight, operating conditions..."
              />
              {itemErrors.description && <p className="text-[11px] text-rose-600 font-semibold">{itemErrors.description}</p>}
            </div>

            {/* SECTION 6: PUBLIC STOREFRONT LISTING */}
            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Store className="w-4 h-4" style={{ color: '#4C3AE3' }} />
                  <span>6. Public Storefront Listing</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={publishToStore}
                  onClick={() => setPublishToStore((v) => !v)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
                    publishToStore ? '' : 'bg-slate-300'
                  }`}
                  style={publishToStore ? { background: '#4C3AE3' } : undefined}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${publishToStore ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
              <p className="text-[11px] text-slate-500 -mt-2">
                List this item for customers to browse and order on the public storefront (/products/shop). Requires a Primary Vendor, a public description, and at least one image.
              </p>

              {publishToStore && (
                <div className="space-y-4 pt-2 border-t border-slate-200">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-600 font-mono uppercase tracking-wider">Public Store Description *</label>
                    <textarea
                      value={storeDescription}
                      onChange={(e) => setStoreDescription(e.target.value)}
                      rows={3}
                      maxLength={5000}
                      className={`w-full p-3 text-xs bg-white border rounded-xl focus:outline-none focus:border-[#4C3AE3] text-slate-900 ${itemErrors.storeDescription ? 'border-rose-400' : 'border-slate-200'}`}
                      placeholder="Customer-facing description shown on the storefront — features, use cases, what's in the box..."
                    />
                    {itemErrors.storeDescription && <p className="text-[11px] text-rose-600 font-semibold">{itemErrors.storeDescription}</p>}
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-600 font-mono uppercase tracking-wider">Store Images * (up to 4)</label>
                    {storeImages.length > 0 && (
                      <div className="flex flex-wrap gap-3 mb-2">
                        {storeImages.map((img, idx) => (
                          <div key={idx} className="relative w-20 h-20 rounded-xl border border-slate-200 overflow-hidden bg-white">
                            <img src={img} alt={`Store image ${idx + 1}`} className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => setStoreImages((prev) => prev.filter((_, i) => i !== idx))}
                              className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/60 text-white hover:bg-rose-600"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {storeImages.length < 4 && (
                      <FileUpload
                        key={storeImages.length}
                        accept=".png,.jpg,.jpeg,.webp"
                        maxSizeMB={MAX_STORE_IMAGE_MB}
                        onFileSelect={handleStoreImageSelect}
                        helperText="PNG, JPG, or WEBP — used on the public storefront product grid"
                      />
                    )}
                    {(storeImageError || itemErrors.storeImages) && (
                      <p className="text-[11px] text-rose-600 font-medium">{storeImageError || itemErrors.storeImages}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <Button type="button" variant="secondary" onClick={() => setIsItemModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={submitting} className="text-white font-bold shadow-md" style={{ background: '#4C3AE3', border: '1px solid #3D2DC9' }}>
                {formId ? 'Update Item Master' : 'Save & Register Item'}
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* MODAL 2: ITEM DETAIL, SPECIFICATIONS & STATUS HISTORY */}
      {selectedItem && (
        <Modal
          isOpen={isDetailModalOpen}
          onClose={() => setIsDetailModalOpen(false)}
          title={`Item Master Detail & GS1 Barcode: ${selectedItem.sku}`}
          maxWidth="3xl"
        >
          <div className="space-y-6 text-xs font-sans">
            {/* Visual Barcode Renderer Box */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 text-center uppercase tracking-widest font-mono">
                Scannable GS1 Barcode Label
              </div>
              <BarcodeRenderer value={selectedItem.barcode} height={80} />
            </div>

            {/* Item Attributes & Pricing Summary */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              {selectedItem.imageUrl && (
                <div className="w-full h-48 rounded-xl overflow-hidden mb-4 border border-slate-200 bg-white flex items-center justify-center">
                  <img src={selectedItem.imageUrl} alt={selectedItem.itemName} className="max-w-full max-h-full object-contain" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                </div>
              )}
              <div className="flex items-center justify-between">
                <div className="text-base font-extrabold text-slate-900">{selectedItem.itemName}</div>
                <Badge variant={selectedItem.status === 'ACTIVE' ? 'success' : selectedItem.status === 'DRAFT' ? 'warning' : 'neutral'}>
                  {selectedItem.status}
                </Badge>
              </div>

              {selectedItem.description && <div className="text-xs text-slate-600 leading-relaxed">{selectedItem.description}</div>}

              <div className="grid grid-cols-2 gap-4 text-xs font-mono border-t border-slate-200 pt-3">
                <div>
                  <span className="text-slate-400 block">SKU Code:</span>
                  <span className="font-bold" style={{ color: '#4C3AE3' }}>{selectedItem.sku}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Barcode EAN:</span>
                  <span className="font-bold text-slate-900">{selectedItem.barcode}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-sans">Retail Selling Price:</span>
                  <span className="font-bold text-slate-900">${Number(selectedItem.sellingPrice).toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-sans">Cost Price:</span>
                  <span className="font-bold text-slate-700">${Number(selectedItem.costPrice).toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-sans font-medium">Product Ownership:</span>
                  {selectedItem.vendorId ? (
                    <Badge variant="indigo" className="normal-case tracking-normal font-semibold">
                      <Building2 className="w-3 h-3" /> {selectedItem.vendorName || 'Vendor Partner'}
                    </Badge>
                  ) : (
                    <Badge variant="purple" className="normal-case tracking-normal font-semibold">
                      <Shield className="w-3 h-3" /> LogiQ-On Internal Stock
                    </Badge>
                  )}
                </div>
                <div>
                  <span className="text-slate-400 block font-sans">Minimum Order Qty:</span>
                  <span className="font-bold text-slate-900">{selectedItem.moq || 1} units</span>
                </div>
              </div>

              {/* Linked Supplier Details */}
              {selectedItem.vendorId && (() => {
                const vendor = registeredVendors.find((v) => v.id === selectedItem.vendorId);
                const poEmail = vendor?.poEmail || selectedItem.supplierEmail;
                const apEmail = vendor?.apEmail;
                if (!vendor && !poEmail) return null;
                return (
                  <div className="border-t border-slate-200 pt-3 space-y-2">
                    <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px] block flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5" style={{ color: '#4C3AE3' }} /> Linked Supplier Details
                    </span>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      {vendor?.companyName && (
                        <div><span className="text-slate-400 block font-sans">Company:</span><span className="font-bold text-slate-900">{vendor.companyName}</span></div>
                      )}
                      {poEmail && (
                        <div><span className="text-slate-400 block font-sans">PO Email:</span><a href={`mailto:${poEmail}`} className="font-bold hover:underline" style={{ color: '#4C3AE3' }}>{poEmail}</a></div>
                      )}
                      {apEmail && (
                        <div><span className="text-slate-400 block font-sans">AP Email:</span><a href={`mailto:${apEmail}`} className="font-bold hover:underline" style={{ color: '#4C3AE3' }}>{apEmail}</a></div>
                      )}
                      {selectedItem.supplierItemCode && (
                        <div><span className="text-slate-400 block font-sans">Supplier Code:</span><span className="font-mono font-bold text-emerald-700">{selectedItem.supplierItemCode}</span></div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Technical Specifications Badges */}
              {selectedItem.attributes && Object.keys(selectedItem.attributes).length > 0 && (
                <div className="space-y-2 border-t border-slate-200 pt-3">
                  <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px] block">
                    Technical Specifications:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(selectedItem.attributes).map(([k, v]) => (
                      <span key={k} className="px-2.5 py-1 rounded-lg border font-semibold text-xs" style={{ background: '#EEF0FE', borderColor: '#D9D4FB', color: '#4C3AE3' }}>
                        <span className="font-bold" style={{ color: '#4C3AE3' }}>{k}:</span> {v}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Lifecycle Status History Timeline */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
                <Clock className="w-4 h-4" style={{ color: '#4C3AE3' }} />
                <span>Lifecycle Status Change Audit History</span>
              </div>

              {selectedItem.statusHistory && selectedItem.statusHistory.length > 0 ? (
                <div className="space-y-2 border-l-2 border-slate-200 pl-4 ml-1">
                  {selectedItem.statusHistory.map((sh, idx) => (
                    <div key={idx} className="relative space-y-0.5">
                      <div className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white" style={{ background: '#4C3AE3' }} />
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">
                          {sh.from} ➔ {sh.to}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(sh.changedAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 font-mono">
                        Changed by <span className="font-bold">{sh.changedBy}</span> {sh.reason ? `• "${sh.reason}"` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-400 italic">No lifecycle status transitions recorded yet.</div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setIsDetailModalOpen(false)}>
                Close Window
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL 3: CSV BULK IMPORT */}
      <Modal isOpen={isCsvModalOpen} onClose={() => setIsCsvModalOpen(false)} title="CSV Bulk Import Item Masters">
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Upload a <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">.csv</span> file containing headers:
            <span className="font-mono block mt-1" style={{ color: '#4C3AE3' }}>
              itemName, sku, barcode, costPrice, sellingPrice, category, uom
            </span>
          </p>

          <FileUpload accept=".csv" onFileSelect={handleCsvSelect} />

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setIsCsvModalOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>

      {/* MODAL 4: ADD CATEGORY */}
      <Modal isOpen={isCatModalOpen} onClose={() => setIsCatModalOpen(false)} title="Register New Category">
        <form onSubmit={handleCreateCategory} className="space-y-4 font-sans text-xs">
          <Input
            label="Category Name"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            maxLength={80}
            error={mdmErrors.catName}
            placeholder="e.g. Wireless Scanners"
          />
          <Select
            label="Parent Category (Optional for Subcategory)"
            value={catParentId}
            onChange={(e) => setCatParentId(e.target.value)}
            options={[
              { value: '', label: 'None (Top Level Category)' },
              ...categories.filter((c) => !c.parentId).map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsCatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="text-white font-bold shadow-md" style={{ background: '#4C3AE3', border: '1px solid #3D2DC9' }}>Create Category</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 4.5: EDIT CATEGORY */}
      <Modal isOpen={isEditCatModalOpen} onClose={() => setIsEditCatModalOpen(false)} title="Edit Category">
        <form onSubmit={handleEditCategory} className="space-y-4 font-sans text-xs">
          <Input
            label="Category Name"
            required
            value={editCatName}
            onChange={(e) => setEditCatName(e.target.value)}
            maxLength={80}
            error={mdmErrors.editCatName}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsEditCatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="text-white font-bold shadow-md" style={{ background: '#4C3AE3', border: '1px solid #3D2DC9' }}>Update Category</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 5: ADD UOM */}
      <Modal isOpen={isUomModalOpen} onClose={() => setIsUomModalOpen(false)} title="Register New Unit of Measure (UOM)">
        <form onSubmit={handleCreateUOM} className="space-y-4 font-sans text-xs">
          <Input
            label="UOM Code (e.g. PCS, BOX, PLT)"
            required
            value={uomCode}
            onChange={(e) => setUomCode(e.target.value.toUpperCase())}
            maxLength={10}
            error={mdmErrors.uomCode}
            placeholder="e.g. BAG"
          />
          <Input
            label="UOM Name"
            required
            value={uomName}
            onChange={(e) => setUomName(e.target.value)}
            maxLength={60}
            error={mdmErrors.uomName}
            placeholder="e.g. Bag of 20"
          />
          <Input
            label="Description (Optional)"
            value={uomDesc}
            onChange={(e) => setUomDesc(e.target.value)}
            maxLength={200}
            error={mdmErrors.uomDesc}
            placeholder="e.g. Sealed poly bag"
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsUomModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="text-white font-bold shadow-md" style={{ background: '#4C3AE3', border: '1px solid #3D2DC9' }}>Register UOM</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 6: EDIT UOM */}
      <Modal isOpen={isEditUomModalOpen} onClose={() => setIsEditUomModalOpen(false)} title="Edit Unit of Measure (UOM)">
        <form onSubmit={handleEditUOM} className="space-y-4 font-sans text-xs">
          <Input
            label="UOM Name"
            required
            value={editUomName}
            onChange={(e) => setEditUomName(e.target.value)}
            maxLength={60}
            error={mdmErrors.editUomName}
          />
          <Input
            label="Description (Optional)"
            value={editUomDesc}
            onChange={(e) => setEditUomDesc(e.target.value)}
            maxLength={200}
            error={mdmErrors.editUomDesc}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsEditUomModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="text-white font-bold shadow-md" style={{ background: '#4C3AE3', border: '1px solid #3D2DC9' }}>Update UOM</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
