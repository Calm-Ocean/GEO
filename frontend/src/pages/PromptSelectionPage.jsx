import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Sparkles, Edit3, Save, X, Play, RefreshCw } from 'lucide-react';
import Navbar from '../components/Navbar';
import { promptAPI, campaignAPI } from '../services/api';

const CATEGORY_LABELS = {
  informational: { label: 'Informational', color: '#6366f1' },
  comparison: { label: 'Comparison', color: '#f59e0b' },
  recommendation: { label: 'Recommendation', color: '#22c55e' },
  problem_solving: { label: 'Problem Solving', color: '#ef4444' },
  discovery: { label: 'Discovery', color: '#06b6d4' },
  review: { label: 'Review', color: '#a855f7' },
};

export default function PromptSelectionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState(null);
  const [prompts, setPrompts] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [campaignRes, promptsRes] = await Promise.all([
        campaignAPI.get(id),
        promptAPI.list(id).catch(() => ({ data: [] })),
      ]);
      setCampaign(campaignRes.data);
      setPrompts(promptsRes.data);
      setSelected(new Set(promptsRes.data.filter((p) => p.is_selected).map((p) => p.id)));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await promptAPI.generate(id);
      setPrompts(res.data);
      setSelected(new Set());
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to generate prompts');
    } finally {
      setGenerating(false);
    }
  };

  const togglePrompt = (promptId) => {
    const next = new Set(selected);
    if (next.has(promptId)) {
      next.delete(promptId);
    } else {
      next.add(promptId);
    }
    setSelected(next);
  };

  const toggleCategory = (category) => {
    const categoryPrompts = prompts.filter((p) => p.category === category);
    const allSelected = categoryPrompts.every((p) => selected.has(p.id));
    const next = new Set(selected);
    categoryPrompts.forEach((p) => {
      if (allSelected) {
        next.delete(p.id);
      } else {
        next.add(p.id);
      }
    });
    setSelected(next);
  };

  const selectAll = () => {
    if (selected.size === prompts.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(prompts.map((p) => p.id)));
    }
  };

  const handleSaveSelection = async () => {
    if (selected.size === 0) {
      alert('Select at least one prompt');
      return;
    }
    setSaving(true);
    try {
      await promptAPI.select(id, Array.from(selected));
      navigate(`/campaign/${id}/run`);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to save selection');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (prompt) => {
    setEditingId(prompt.id);
    setEditText(prompt.text);
  };

  const saveEdit = async (promptId) => {
    try {
      await promptAPI.edit(id, promptId, editText);
      setPrompts(prompts.map((p) => (p.id === promptId ? { ...p, text: editText } : p)));
      setEditingId(null);
    } catch {
      alert('Failed to save edit');
    }
  };

  // Group prompts by category
  const grouped = {};
  prompts.forEach((p) => {
    if (!grouped[p.category]) grouped[p.category] = [];
    grouped[p.category].push(p);
  });

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="page-container">
          <div className="skeleton" style={{ height: 32, width: 200, marginBottom: 24 }} />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton" style={{ height: 60, marginBottom: 12 }} />
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="page-container">
        <div className="prompt-header">
          <div>
            <h1 className="page-title">
              {prompts.length > 0 ? 'Select Prompts' : 'Generate Prompts'}
            </h1>
            <p className="page-subtitle">
              {campaign?.brand_name} vs. {campaign?.competitors?.join(', ')}
            </p>
          </div>
          <div className="prompt-header-actions">
            <button
              className="btn btn-secondary"
              onClick={handleGenerate}
              disabled={generating}
            >
              <RefreshCw size={16} className={generating ? 'spin' : ''} />
              {generating ? 'Generating...' : prompts.length > 0 ? 'Regenerate' : 'Generate Prompts'}
            </button>
            {prompts.length > 0 && (
              <button
                className="btn btn-primary"
                onClick={handleSaveSelection}
                disabled={saving || selected.size === 0}
              >
                <Play size={16} />
                {saving ? 'Saving...' : `Run ${selected.size} Prompts`}
              </button>
            )}
          </div>
        </div>

        {prompts.length === 0 ? (
          <div className="empty-prompts glass-card animate-fade-in">
            <Sparkles size={40} />
            <h3>Generate AI-Powered Prompts</h3>
            <p>
              Click "Generate Prompts" to create human-like search queries
              <br />tailored to <strong>{campaign?.brand_name}</strong> and its competitors
            </p>
            <button className="btn btn-primary btn-lg" onClick={handleGenerate} disabled={generating}>
              <Sparkles size={18} />
              {generating ? 'Generating with AI...' : 'Generate Prompts'}
            </button>
          </div>
        ) : (
          <>
            {/* Select All Bar */}
            <div className="select-all-bar glass-card">
              <label className="checkbox-custom" onClick={selectAll}>
                <input type="checkbox" checked={selected.size === prompts.length} readOnly />
                <span>Select All ({prompts.length} prompts)</span>
              </label>
              <span className="selected-count">{selected.size} selected</span>
            </div>

            {/* Grouped Prompts */}
            {Object.entries(grouped).map(([category, categoryPrompts]) => {
              const catConfig = CATEGORY_LABELS[category] || { label: category, color: '#888' };
              const allCatSelected = categoryPrompts.every((p) => selected.has(p.id));

              return (
                <div key={category} className="prompt-category animate-fade-in">
                  <div className="category-header" onClick={() => toggleCategory(category)}>
                    <div className="category-label" style={{ '--cat-color': catConfig.color }}>
                      <div className="category-dot" />
                      <span>{catConfig.label}</span>
                      <span className="category-count">{categoryPrompts.length}</span>
                    </div>
                    <label className="checkbox-custom">
                      <input type="checkbox" checked={allCatSelected} readOnly />
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Select all</span>
                    </label>
                  </div>

                  <div className="prompt-list">
                    {categoryPrompts.map((prompt) => (
                      <div
                        key={prompt.id}
                        className={`prompt-item glass-card ${selected.has(prompt.id) ? 'selected' : ''}`}
                      >
                        <div className="prompt-item-main" onClick={() => togglePrompt(prompt.id)}>
                          <input
                            type="checkbox"
                            checked={selected.has(prompt.id)}
                            readOnly
                          />
                          {editingId === prompt.id ? (
                            <div className="prompt-edit" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="text"
                                className="input-field"
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                autoFocus
                              />
                              <button className="btn btn-ghost btn-sm" onClick={() => saveEdit(prompt.id)}>
                                <Save size={14} />
                              </button>
                              <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <span className="prompt-text">{prompt.text}</span>
                          )}
                        </div>
                        {editingId !== prompt.id && (
                          <button
                            className="btn btn-ghost btn-sm prompt-edit-btn"
                            onClick={(e) => { e.stopPropagation(); startEdit(prompt); }}
                          >
                            <Edit3 size={13} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>

      <style>{`
        .prompt-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 28px;
          gap: 16px;
          flex-wrap: wrap;
        }
        .prompt-header-actions { display: flex; gap: 10px; }
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .empty-prompts {
          text-align: center;
          padding: 60px 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          color: var(--text-muted);
        }
        .empty-prompts h3 { color: var(--text-primary); }
        .empty-prompts p { color: var(--text-secondary); margin-bottom: 8px; }
        .select-all-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 20px;
          margin-bottom: 24px;
        }
        .selected-count {
          font-size: 13px;
          font-weight: 600;
          color: var(--accent-primary);
        }
        .prompt-category { margin-bottom: 28px; }
        .category-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
          cursor: pointer;
          padding: 4px 0;
        }
        .category-label {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
          font-weight: 600;
        }
        .category-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: var(--cat-color);
        }
        .category-count {
          font-size: 11px;
          padding: 2px 8px;
          border-radius: var(--radius-full);
          background: var(--bg-glass);
          color: var(--text-muted);
          font-weight: 500;
        }
        .prompt-list { display: flex; flex-direction: column; gap: 8px; }
        .prompt-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 14px 18px;
          cursor: pointer;
          transition: all var(--transition-fast);
        }
        .prompt-item.selected {
          border-color: rgba(99, 102, 241, 0.3);
          background: rgba(99, 102, 241, 0.05);
        }
        .prompt-item-main {
          display: flex;
          align-items: center;
          gap: 12px;
          flex: 1;
        }
        .prompt-text {
          font-size: 14px;
          line-height: 1.5;
        }
        .prompt-edit {
          display: flex;
          gap: 6px;
          flex: 1;
        }
        .prompt-edit .input-field {
          font-size: 14px;
          padding: 8px 12px;
        }
        .prompt-edit-btn {
          opacity: 0;
          transition: opacity var(--transition-fast);
        }
        .prompt-item:hover .prompt-edit-btn {
          opacity: 1;
        }
        @media (max-width: 768px) {
          .prompt-header { flex-direction: column; }
          .prompt-header-actions { width: 100%; }
          .prompt-header-actions .btn { flex: 1; justify-content: center; }
        }
      `}</style>
    </>
  );
}
