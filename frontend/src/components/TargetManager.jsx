import React, { useState } from 'react';
import { assetUrl } from '../config';

export default function TargetManager({ targets, onAddTarget, onDeleteTarget }) {
  const [label, setLabel] = useState('');
  const [priority, setPriority] = useState('Normal');
  const [threshold, setThreshold] = useState(0.70);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isTraining, setIsTraining] = useState(false);
  const [statusText, setStatusText] = useState('');

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setFile(selected);
      setPreviewUrl(URL.createObjectURL(selected));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!label || !file) {
      alert('Please provide a label and an image file.');
      return;
    }

    setIsTraining(true);
    setStatusText('Processing image and generating SIFT descriptors...');

    setTimeout(async () => {
      const formData = new FormData();
      formData.append('label', label);
      formData.append('priority', priority);
      formData.append('threshold', parseFloat(threshold));
      formData.append('file', file);

      try {
        await onAddTarget(formData);
        setLabel('');
        setFile(null);
        setPreviewUrl(null);
        setPriority('Normal');
        setThreshold(0.70);
      } catch (err) {
        alert('Registration failed: ' + err.message);
      } finally {
        setIsTraining(false);
        setStatusText('');
      }
    }, 1500);
  };

  return (
    <div className="flex flex-col gap-5 w-full">

      {/* Top Header */}
      <div className="panel flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-main)] tracking-tight">
            Target Reference Database
          </h1>
          <p className="text-xs text-[var(--text-sub)] mt-1">
            Manage reference images and matching sensitivity thresholds for authorized individuals and custom targets.
          </p>
        </div>

        <span className="tag tag-gray text-xs px-3 py-1 font-medium">
          {targets.length} Registered Target{targets.length !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left Col: Upload & Add Target Form */}
        <div className="lg:col-span-5 panel flex flex-col gap-5">
          <h2 className="text-sm font-semibold text-[var(--text-main)] pb-3 border-b border-[var(--border)]">
            Add New Target
          </h2>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4 text-xs">

            {/* Image Preview / File Input */}
            <div>
              <label className="text-xs font-semibold text-[var(--text-main)] block mb-1.5 pl-1">
                Reference Image (JPG/PNG) *
              </label>

              {previewUrl ? (
                <div className="relative aspect-video rounded overflow-hidden border border-[var(--border)] bg-black mb-2">
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="w-full h-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => { setFile(null); setPreviewUrl(null); }}
                    className="absolute top-2 right-2 px-2 py-0.5 rounded bg-red-600 text-white text-[10px]"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="form-input text-xs"
                  required
                />
              )}
            </div>

            {/* Label Input */}
            <div>
              <label className="text-xs font-semibold text-[var(--text-main)] block mb-1.5 pl-1">
                Target Label Name *
              </label>
              <input
                type="text"
                placeholder="e.g. Authorized Staff, Person 1"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="form-input text-xs"
                required
              />
            </div>

            {/* Priority & Threshold */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-[var(--text-main)] block mb-1.5 pl-1">
                  Alert Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="form-select text-xs w-full"
                >
                  <option value="Normal">Normal</option>
                  <option value="Critical">Critical (Alarm)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-main)] block mb-1.5 pl-1">
                  Threshold ({Math.round(threshold * 100)}%)
                </label>
                <input
                  type="range"
                  min="0.50"
                  max="0.90"
                  step="0.05"
                  value={threshold}
                  onChange={(e) => setThreshold(parseFloat(e.target.value))}
                  className="w-full mt-2"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isTraining || !file || !label}
              className="btn btn-primary py-2.5 px-4 text-xs font-semibold mt-1"
            >
              {isTraining ? statusText : 'Register & Extract Descriptors'}
            </button>

          </form>
        </div>

        {/* Right Cols: Target Gallery */}
        <div className="lg:col-span-7 panel flex flex-col gap-5">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
            <h2 className="text-sm font-semibold text-[var(--text-main)]">
              Enrolled Targets ({targets.length})
            </h2>
            <span className="text-xs text-[var(--text-sub)]">
              SIFT Feature Descriptors
            </span>
          </div>

          {targets.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {targets.map(target => {
                const primaryImage = target.reference_images?.[0];
                const imageCount = target.reference_images?.length || 1;

                return (
                  <div
                    key={target.id}
                    className="p-4 rounded-lg border border-[var(--border)] bg-[var(--bg-muted)] flex flex-col justify-between gap-3 text-xs"
                  >
                    <div className="flex gap-3 items-start">
                      {primaryImage ? (
                        <img
                          src={assetUrl(primaryImage)}
                          alt={target.label}
                          className="w-14 h-14 rounded object-cover border border-[var(--border)] shrink-0 bg-slate-800"
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                      ) : (
                        <div className="w-14 h-14 rounded bg-[var(--bg-card)] border border-[var(--border)] flex items-center justify-center shrink-0 text-gray-400">
                          Photo
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <p className="font-semibold text-sm text-[var(--text-main)] truncate">
                            {target.label}
                          </p>
                          <span className={`tag text-[10px] ${target.priority === 'Critical' ? 'tag-red' : 'tag-gray'
                            }`}>
                            {target.priority}
                          </span>
                        </div>

                        <p className="text-[11px] text-[var(--text-sub)] font-mono">
                          Threshold: {Math.round((target.threshold || 0.70) * 100)}%
                        </p>
                        <p className="text-[11px] text-[var(--text-sub)]">
                          Reference variations: {imageCount}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border)] text-[11px]">
                      <span className="tag tag-green text-[10px]">
                        Trained
                      </span>

                      <button
                        onClick={() => onDeleteTarget(target.id)}
                        className="btn btn-danger-outline text-[11px] py-0.5 px-2"
                        title="Delete target"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[var(--text-muted)] text-xs">
              <p className="font-medium text-[var(--text-main)]">No targets registered.</p>
              <p className="text-[11px] mt-0.5">Upload a photo to create a reference profile.</p>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
