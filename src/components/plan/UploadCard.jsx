// src/components/plan/UploadCard.jsx — Floor plan uploader (8 files, drag/drop, Ctrl+V paste, camera, 1600px/900px compression, Cancel) (§11.2).
import React, { useEffect, useRef, useState } from 'react';
import { Upload, Camera, X, Sparkles, FileText, Wand2, StopCircle } from 'lucide-react';
import { uid } from '../../data/factories.js';
import { toast } from '../../store/toastStore.js';
import { Button } from '../../ui/Button.jsx';
import { Chips } from '../../ui/Chips.jsx';
import { Select } from '../../ui/Select.jsx';
import { Badge } from '../../ui/Badge.jsx';

const CATEGORIES = [
  'Floor Plan / Sketch',
  'Handwritten Notes',
  'Site Photos',
  'WhatsApp / Requirement',
  'Reference Style',
];

const MAX_FILES = 8;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_PDF_BYTES = 3 * 1024 * 1024;

function compressImage(file, maxSide, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error('Failed to read file'));
    r.onload = () => resolve(String(r.result || ''));
    r.readAsDataURL(file);
  });
}

function readAsText(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error('Failed to read text file'));
    r.onload = () => resolve(String(r.result || ''));
    r.readAsText(file);
  });
}

export function UploadCard({
  files = [],
  reading = false,
  onChangeFiles,
  onReadPlan,
  onCancelRead,
  onSkipManual,
  onLoadFixture,
}) {
  const [defaultTag, setDefaultTag] = useState(CATEGORIES[0]);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const apiPayloadMapRef = useRef(new Map()); // id -> { base64, mimeType, textContent }

  const processFileList = async (rawList) => {
    const incoming = Array.from(rawList || []);
    if (!incoming.length) return;
    const roomLeft = MAX_FILES - files.length;
    if (roomLeft <= 0) {
      toast.warning(`Maximum ${MAX_FILES} files allowed.`);
      return;
    }

    const added = [];
    for (const file of incoming.slice(0, roomLeft)) {
      const isImg = file.type.startsWith('image/');
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const isTxt = file.type.startsWith('text/') || file.name.toLowerCase().endsWith('.txt');

      if (!isImg && !isPdf && !isTxt) {
        toast.error(`Unsupported file type: ${file.name}`);
        continue;
      }
      if (isImg && file.size > MAX_IMAGE_BYTES) {
        toast.error(`"${file.name}" exceeds 12 MB limit.`);
        continue;
      }
      if (isPdf && file.size > MAX_PDF_BYTES) {
        toast.error(`PDF "${file.name}" exceeds 3 MB limit.`);
        continue;
      }

      try {
        const id = uid('fl');
        if (isImg) {
          const [fullUrl, previewUrl] = await Promise.all([
            compressImage(file, 1600, 0.82),
            compressImage(file, 900, 0.72),
          ]);
          const base64 = fullUrl.split(',')[1] || '';
          apiPayloadMapRef.current.set(id, { base64, mimeType: 'image/jpeg' });
          added.push({
            id,
            name: file.name || 'Pasted image.jpg',
            kind: 'image',
            category: defaultTag,
            caption: '',
            previewUrl,
          });
        } else if (isPdf) {
          const dataUrl = await readAsDataUrl(file);
          const base64 = dataUrl.split(',')[1] || '';
          apiPayloadMapRef.current.set(id, { base64, mimeType: 'application/pdf' });
          added.push({
            id,
            name: file.name,
            kind: 'pdf',
            category: defaultTag,
            caption: '',
            previewUrl: '',
          });
        } else {
          const textContent = await readAsText(file);
          apiPayloadMapRef.current.set(id, { textContent });
          added.push({
            id,
            name: file.name,
            kind: 'text',
            category: 'WhatsApp / Requirement',
            caption: textContent.slice(0, 80),
            previewUrl: '',
            textContent,
          });
        }
      } catch (err) {
        toast.error(err?.message || `Could not add ${file.name}`);
      }
    }

    if (added.length) {
      // Floor plans first (§11.2)
      const merged = [...files, ...added].sort((a, b) => {
        const aPlan = a.category === 'Floor Plan / Sketch' ? 0 : 1;
        const bPlan = b.category === 'Floor Plan / Sketch' ? 0 : 1;
        return aPlan - bPlan;
      });
      onChangeFiles(merged);
      toast.success(`Added ${added.length} file${added.length === 1 ? '' : 's'}`);
    }
  };

  // Ctrl+V paste listener for images
  useEffect(() => {
    const onPaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const pastedFiles = [];
      for (const item of items) {
        if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f) pastedFiles.push(f);
        }
      }
      if (pastedFiles.length) processFileList(pastedFiles);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, defaultTag]);

  const handleTriggerRead = () => {
    const enriched = files.map((f) => {
      const mem = apiPayloadMapRef.current.get(f.id);
      if (mem) return { ...f, ...mem };
      if (f.previewUrl && f.previewUrl.startsWith('data:image/')) {
        return { ...f, base64: f.previewUrl.split(',')[1], mimeType: 'image/jpeg' };
      }
      return f;
    });
    // Check total payload size < 3.6 MB (§11.2)
    const totalBytes = enriched.reduce((a, f) => a + (f.base64 ? f.base64.length * 0.75 : 0), 0);
    if (totalBytes > 3.6 * 1024 * 1024) {
      toast.error('Combined upload size exceeds 3.6 MB API limit. Remove an extra photo and retry.');
      return;
    }
    onReadPlan(enriched);
  };

  return (
    <section className="bg-surface border border-border rounded-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">1. Upload floor plan &amp; site notes</h2>
          <p className="text-[13px] text-muted">
            AI reads only what is drawn or written; our engines decide modules and prices. Up to 8 files.
          </p>
        </div>
        <Badge variant="neutral">{files.length} / {MAX_FILES} files</Badge>
      </div>

      {/* Quick tag selector */}
      <Chips
        size="sm"
        ariaLabel="Default upload category"
        value={defaultTag}
        onChange={setDefaultTag}
        options={CATEGORIES}
      />

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          processFileList(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-card p-6 text-center transition-colors ${
          dragging ? 'border-brand bg-brand-soft/30' : 'border-border bg-canvas/60'
        }`}
      >
        <div className="flex flex-col items-center gap-2">
          <Upload className="w-6 h-6 text-muted" aria-hidden="true" />
          <p className="text-[14px] text-ink font-medium">
            Drag &amp; drop floor plan images/PDFs here, or press <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-[12px]">Ctrl+V</kbd> to paste
          </p>
          <p className="text-[12px] text-muted">
            Images up to 12 MB (auto-compressed) · PDFs up to 3 MB · Text notes
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Button size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()}>
              <Upload className="w-4 h-4" /> Browse files
            </Button>
            <Button size="sm" variant="secondary" onClick={() => cameraInputRef.current?.click()}>
              <Camera className="w-4 h-4" /> Take photo
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,application/pdf,.txt"
            className="hidden"
            onChange={(e) => {
              processFileList(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              processFileList(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Uploaded File Cards */}
      {files.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {files.map((f) => (
            <div key={f.id} className="border border-border rounded-[12px] bg-canvas/50 p-2.5 space-y-2">
              <div className="relative h-28 bg-surface rounded-[8px] border border-border overflow-hidden flex items-center justify-center">
                {f.previewUrl ? (
                  <img src={f.previewUrl} alt={f.name} className="w-full h-full object-contain" />
                ) : (
                  <div className="flex flex-col items-center text-muted text-[12px] p-2">
                    <FileText className="w-6 h-6 mb-1" />
                    <span className="truncate max-w-[180px]">{f.name}</span>
                  </div>
                )}
                <button
                  type="button"
                  aria-label={`Remove ${f.name}`}
                  onClick={() => {
                    apiPayloadMapRef.current.delete(f.id);
                    onChangeFiles(files.filter((x) => x.id !== f.id));
                  }}
                  className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-surface/90 border border-border flex items-center justify-center text-ink hover:text-danger cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <Select
                aria-label="File category"
                size="sm"
                value={f.category}
                onChange={(category) =>
                  onChangeFiles(files.map((x) => (x.id === f.id ? { ...x, category } : x)))
                }
                options={CATEGORIES}
              />
              <input
                type="text"
                aria-label="File caption"
                value={f.caption || ''}
                onChange={(e) =>
                  onChangeFiles(files.map((x) => (x.id === f.id ? { ...x, caption: e.target.value } : x)))
                }
                placeholder='Caption (e.g. "Kitchen left wall sink")'
                className="w-full h-8 px-2.5 bg-surface border border-border rounded-[8px] text-[12px]"
              />
            </div>
          ))}
        </div>
      )}

      {/* Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" disabled={reading} onClick={onSkipManual}>
            Skip AI, enter rooms manually
          </Button>
          <Button variant="ghost" disabled={reading} onClick={onLoadFixture}>
            <Wand2 className="w-4 h-4" /> Test with sample 3BHK plan
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {reading && (
            <Button variant="danger" onClick={onCancelRead}>
              <StopCircle className="w-4 h-4" /> Cancel
            </Button>
          )}
          <Button
            variant="primary"
            loading={reading}
            disabled={files.length === 0}
            onClick={handleTriggerRead}
          >
            <Sparkles className="w-4 h-4" /> {reading ? 'Reading plan…' : 'Read the floor plan'}
          </Button>
        </div>
      </div>
    </section>
  );
}

export default UploadCard;
