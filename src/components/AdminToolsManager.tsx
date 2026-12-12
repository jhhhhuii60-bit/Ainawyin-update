import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Pencil,
  Plus,
  Search,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import {
  FREE_TIER_OPTIONS,
  TOOL_CATEGORY_OPTIONS,
  getToolFreeTierStatus,
  sanitizeProsConsList,
  validateAndNormalizeToolInput,
} from '../shared/logic';
import type { FreeTierStatus, ToolCategoryId, ToolItem } from '../shared/types';
import { apiFetch } from '../utils/api';
import { FreeTierBadge, ToolLogo, getFreeTierVisual } from './FreeTierBadge';
import { useToast } from './ToastContext';

interface AdminToolsManagerProps {
  tools: ToolItem[];
  onChanged: () => Promise<void>;
}

export const AdminToolsManager: React.FC<AdminToolsManagerProps> = ({ tools, onChanged }) => {
  const { notify } = useToast();
  const formRef = useRef<HTMLFormElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [provider, setProvider] = useState('');
  const [url, setUrl] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [category, setCategory] = useState<ToolCategoryId>('ai-tao-video');
  const [description, setDescription] = useState('');
  const [freeTierStatus, setFreeTierStatus] = useState<FreeTierStatus | ''>('');
  const [freeTierNote, setFreeTierNote] = useState('');
  const [warningNote, setWarningNote] = useState('');
  const [featured, setFeatured] = useState(false);

  const [pros, setPros] = useState<string[]>([]);
  const [proDraft, setProDraft] = useState('');
  const [cons, setCons] = useState<string[]>([]);
  const [conDraft, setConDraft] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // List filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCat, setFilterCat] = useState<'all' | ToolCategoryId>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | FreeTierStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setProvider('');
    setUrl('');
    setLogoUrl('');
    setCategory('ai-tao-video');
    setDescription('');
    setFreeTierStatus('');
    setFreeTierNote('');
    setWarningNote('');
    setFeatured(false);
    setPros([]);
    setProDraft('');
    setCons([]);
    setConDraft('');
    setFormError(null);
  };

  const handleStartEdit = (tool: ToolItem) => {
    setEditingId(tool.id);
    setName(tool.name || '');
    setProvider(tool.provider || '');
    setUrl(tool.url || '');
    setLogoUrl(tool.logoUrl || '');
    setCategory(tool.category || 'ai-tao-video');
    setDescription(tool.description || '');
    setFreeTierStatus(getToolFreeTierStatus(tool) ?? '');
    setFreeTierNote(tool.freeTierNote || '');
    setWarningNote(tool.warningNote || '');
    setFeatured(Boolean(tool.featured));
    setPros([...(tool.pros ?? [])]);
    setProDraft('');
    setCons([...(tool.cons ?? [])]);
    setConDraft('');
    setFormError(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleAddPro = () => {
    const clean = proDraft.replace(/\s+/g, ' ').trim();
    if (!clean) return;
    setPros((prev) => sanitizeProsConsList([...prev, clean]));
    setProDraft('');
  };

  const handleUpdatePro = (index: number, value: string) => {
    setPros((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const handleRemovePro = (index: number) => {
    setPros((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddCon = () => {
    const clean = conDraft.replace(/\s+/g, ' ').trim();
    if (!clean) return;
    setCons((prev) => sanitizeProsConsList([...prev, clean]));
    setConDraft('');
  };

  const handleUpdateCon = (index: number, value: string) => {
    setCons((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const handleRemoveCon = (index: number) => {
    setCons((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const finalPros = sanitizeProsConsList(
      proDraft.trim() ? [...pros, proDraft.trim()] : pros
    );
    const finalCons = sanitizeProsConsList(
      conDraft.trim() ? [...cons, conDraft.trim()] : cons
    );

    const payload = {
      name,
      provider,
      url,
      logoUrl,
      category,
      description,
      freeTierStatus: freeTierStatus || undefined,
      freeTierNote,
      warningNote,
      featured,
      pros: finalPros,
      cons: finalCons,
    };

    const check = validateAndNormalizeToolInput(payload);
    if (!check.ok) {
      setFormError(check.error);
      notify({
        kind: 'error',
        title: 'Thông tin công cụ chưa hợp lệ',
        message: check.error,
      });
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await apiFetch(`/api/admin/tools/${encodeURIComponent(editingId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify({
          kind: 'success',
          title: 'Đã cập nhật công cụ AI',
          message: `Thông tin ${check.data.name} đã được lưu và đồng bộ ra trang chủ.`,
        });
      } else {
        await apiFetch('/api/admin/tools', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify({
          kind: 'success',
          title: 'Đã thêm công cụ AI mới',
          message: `${check.data.name} đã xuất hiện trong danh mục AINAWYIN 2.0.`,
        });
      }
      resetForm();
      await onChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể lưu công cụ.';
      setFormError(msg);
      notify({
        kind: 'error',
        title: editingId ? 'Cập nhật thất bại' : 'Thêm công cụ thất bại',
        message: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (tool: ToolItem) => {
    setDeletingId(tool.id);
    try {
      await apiFetch(`/api/admin/tools/${encodeURIComponent(tool.id)}`, {
        method: 'DELETE',
      });
      if (editingId === tool.id) {
        resetForm();
      }
      setConfirmDeleteId(null);
      await onChanged();
      notify({
        kind: 'success',
        title: 'Đã xóa công cụ',
        message: `${tool.name} đã được gỡ khỏi danh mục.`,
      });
    } catch (err) {
      notify({
        kind: 'error',
        title: 'Xóa thất bại',
        message: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tools.filter((t) => {
      if (filterCat !== 'all' && t.category !== filterCat) return false;
      if (filterStatus !== 'all' && getToolFreeTierStatus(t) !== filterStatus) return false;
      if (!q) return true;
      return [t.name, t.provider, t.domain, t.description, ...(t.pros ?? []), ...(t.cons ?? [])]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [tools, searchQuery, filterCat, filterStatus]);

  return (
    <div className="mt-6 space-y-6">
      {/* Add / Edit Tool Form */}
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-white/10 bg-[#0d0d16] p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            {editingId ? (
              <Pencil className="h-4 w-4 text-amber-300" />
            ) : (
              <Plus className="h-4 w-4 text-fuchsia-400" />
            )}
            <h2 className="text-base font-bold text-white sm:text-lg">
              {editingId ? `Chỉnh sửa công cụ: ${name}` : 'Thêm công cụ AI mới'}
            </h2>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
              <span>Hủy chỉnh sửa</span>
            </button>
          )}
        </div>

        {/* Core Fields */}
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Tên công cụ AI *</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Runway Gen-4"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">Nhà phát triển</span>
            <input
              type="text"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              placeholder="Ví dụ: Runway AI"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">URL trang web *</span>
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">Danh mục công cụ AI</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ToolCategoryId)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-fuchsia-500/60"
            >
              {TOOL_CATEGORY_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Logo / Hình ảnh công cụ (tùy chọn)
            </span>
            <input
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://... (để trống để tự lấy favicon)"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Ghi chú hạn mức gói miễn phí
            </span>
            <input
              type="text"
              value={freeTierNote}
              onChange={(e) => setFreeTierNote(e.target.value)}
              placeholder="Ví dụ: 50 credit mỗi ngày"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
            />
          </label>
        </div>

        {/* Description & Warning Note */}
        <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-3">
          <label className="block lg:col-span-2">
            <span className="text-xs font-medium text-slate-300">Mô tả ngắn</span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả ngắn gọn chức năng chính của công cụ AI..."
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
            />
          </label>

          <div className="space-y-2.5">
            <label className="block">
              <span className="text-xs font-medium text-slate-300">Lưu ý thêm (tùy chọn)</span>
              <input
                type="text"
                value={warningNote}
                onChange={(e) => setWarningNote(e.target.value)}
                placeholder="Ví dụ: Cần VPN hoặc đăng nhập Google"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
              />
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
              <Star className="h-3.5 w-3.5 text-amber-400" />
              <span>Đánh dấu công cụ nổi bật</span>
            </label>
          </div>
        </div>

        {/* 3. Trạng thái gói miễn phí (Bắt buộc chọn 1 trong 3 - không tự động gán) */}
        <div className="mt-5 rounded-2xl border border-white/10 bg-black/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-white uppercase tracking-wider">
              Trạng thái gói miễn phí * (Chỉ chọn một trong ba)
            </p>
            {!freeTierStatus && (
              <span className="text-[11px] text-amber-300">
                Chưa chọn — vui lòng xác minh và chọn 1 trạng thái
              </span>
            )}
          </div>

          <div
            role="radiogroup"
            aria-label="Trạng thái gói miễn phí"
            className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3"
          >
            {FREE_TIER_OPTIONS.map((opt) => {
              const selected = freeTierStatus === opt.value;
              const visual = getFreeTierVisual(opt.value);
              const Icon = visual.icon;

              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setFreeTierStatus(opt.value)}
                  className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                    selected
                      ? `${visual.panelClass} ring-2 ring-white/30`
                      : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/25 hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-white">
                      <Icon className={`h-4 w-4 shrink-0 ${visual.iconColor}`} />
                      <span>{opt.label}</span>
                    </span>
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? 'border-white bg-white text-black'
                          : 'border-white/30 bg-transparent'
                      }`}
                    >
                      {selected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
                    {opt.shortDescription}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2A & 2B. Trường Ưu điểm & Nhược điểm */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* A. Ưu điểm */}
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.04] p-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="admin-pro-input"
                className="flex items-center gap-2 text-xs font-bold text-emerald-300 uppercase tracking-wider"
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                <span>Ưu điểm ({pros.length})</span>
              </label>
              <span className="text-[11px] text-slate-400">Nhấn (+) để thêm từng mục</span>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <input
                id="admin-pro-input"
                type="text"
                value={proDraft}
                onChange={(e) => setProDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddPro();
                  }
                }}
                placeholder="Nhập ưu điểm rồi nhấn (+)..."
                className="min-h-[42px] flex-1 rounded-xl border border-emerald-500/30 bg-black/50 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                onClick={handleAddPro}
                aria-label="Thêm ưu điểm"
                className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-black transition hover:bg-emerald-400"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
              </button>
            </div>

            {pros.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {pros.map((item, idx) => (
                  <li key={`pro-item-${idx}`} className="flex items-center gap-2">
                    <span className="text-xs font-bold text-emerald-400" aria-hidden="true">
                      •
                    </span>
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => handleUpdatePro(idx, e.target.value)}
                      aria-label={`Ưu điểm ${idx + 1}`}
                      className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-400/60"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePro(idx)}
                      aria-label={`Xóa ưu điểm ${item}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-slate-400">
                Chưa có ưu điểm nào. Nhập nội dung và bấm nút (+).
              </p>
            )}
          </div>

          {/* B. Nhược điểm */}
          <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.04] p-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="admin-con-input"
                className="flex items-center gap-2 text-xs font-bold text-rose-300 uppercase tracking-wider"
              >
                <ThumbsDown className="h-3.5 w-3.5" />
                <span>Nhược điểm ({cons.length})</span>
              </label>
              <span className="text-[11px] text-slate-400">Nhấn (+) để thêm từng mục</span>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <input
                id="admin-con-input"
                type="text"
                value={conDraft}
                onChange={(e) => setConDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCon();
                  }
                }}
                placeholder="Nhập nhược điểm rồi nhấn (+)..."
                className="min-h-[42px] flex-1 rounded-xl border border-rose-500/30 bg-black/50 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-rose-400"
              />
              <button
                type="button"
                onClick={handleAddCon}
                aria-label="Thêm nhược điểm"
                className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white transition hover:bg-rose-400"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
              </button>
            </div>

            {cons.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {cons.map((item, idx) => (
                  <li key={`con-item-${idx}`} className="flex items-center gap-2">
                    <span className="text-xs font-bold text-rose-400" aria-hidden="true">
                      •
                    </span>
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => handleUpdateCon(idx, e.target.value)}
                      aria-label={`Nhược điểm ${idx + 1}`}
                      className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-rose-400/60"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveCon(idx)}
                      aria-label={`Xóa nhược điểm ${item}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-slate-400">
                Chưa có nhược điểm nào. Nhập nội dung và bấm nút (+).
              </p>
            )}
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <span>{formError}</span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/20 transition hover:opacity-95 disabled:opacity-60"
          >
            {submitting
              ? 'Đang lưu...'
              : editingId
                ? 'Lưu thay đổi công cụ'
                : 'Thêm vào danh mục'}
          </button>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[44px] rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/10"
            >
              Hủy bỏ
            </button>
          )}
        </div>
      </form>

      {/* Existing Tools List + Search & Filters */}
      <div className="rounded-2xl border border-white/10 bg-[#0d0d16] p-4 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-base font-bold text-white">
              Danh sách công cụ hiện có ({filteredTools.length}/{tools.length})
            </h3>
            <p className="text-xs text-slate-400">
              Nhấn Chỉnh sửa để cập nhật trạng thái miễn phí, ưu/nhược điểm hoặc thông tin bất kỳ.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="relative">
              <span className="sr-only">Tìm công cụ trong quản trị</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên, nhà phát triển..."
                className="w-full rounded-xl border border-white/10 bg-black/50 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60 sm:w-52"
              />
            </label>

            <select
              aria-label="Lọc theo danh mục"
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value as 'all' | ToolCategoryId)}
              className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none"
            >
              <option value="all">Tất cả danh mục</option>
              {TOOL_CATEGORY_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo trạng thái miễn phí"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'all' | FreeTierStatus)}
              className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none"
            >
              <option value="all">Mọi trạng thái</option>
              {FREE_TIER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map((t) => {
            const status = getToolFreeTierStatus(t);
            const isEditing = editingId === t.id;
            const isConfirmingDelete = confirmDeleteId === t.id;

            return (
              <div
                key={t.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition ${
                  isEditing
                    ? 'border-amber-400/60 bg-amber-500/[0.08]'
                    : 'border-white/10 bg-black/35 hover:border-white/20'
                }`}
              >
                <div className="flex items-start gap-3">
                  <ToolLogo tool={t} sizeClass="h-10 w-10 rounded-xl" imgClass="h-6 w-6 object-contain" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-white">{t.name}</p>
                    <p className="truncate text-xs text-slate-400">
                      {t.provider} · {t.domain}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <FreeTierBadge status={status} />
                      <span className="text-[11px] text-emerald-300 tabular-nums">
                        +{t.pros?.length ?? 0} ưu
                      </span>
                      <span className="text-[11px] text-rose-300 tabular-nums">
                        −{t.cons?.length ?? 0} nhược
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-2.5">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(t)}
                    aria-label={`Chỉnh sửa ${t.name}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-400/50 hover:bg-amber-500/15 hover:text-amber-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Chỉnh sửa</span>
                  </button>

                  {isConfirmingDelete ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === t.id}
                        onClick={() => void handleDelete(t)}
                        className="rounded-lg bg-rose-500 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-400 disabled:opacity-60"
                      >
                        {deletingId === t.id ? '...' : 'Xác nhận'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-white/15 px-2 py-1.5 text-xs text-slate-300 hover:bg-white/10"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(t.id)}
                      aria-label={`Xóa ${t.name}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {filteredTools.length === 0 && (
          <p className="mt-6 text-center text-xs text-slate-400">
            Không tìm thấy công cụ nào khớp với bộ lọc hiện tại.
          </p>
        )}
      </div>
    </div>
  );
};
