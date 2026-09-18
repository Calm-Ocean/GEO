import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, X, Plus, Sparkles, Building2, Users } from 'lucide-react';
import Navbar from '../components/Navbar';
import { campaignAPI } from '../services/api';

export default function NewCampaignPage() {
  const [step, setStep] = useState(1);
  const [brandName, setBrandName] = useState('');
  const [competitors, setCompetitors] = useState(['']);
  const [industry, setIndustry] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const addCompetitor = () => {
    if (competitors.length < 6) {
      setCompetitors([...competitors, '']);
    }
  };

  const removeCompetitor = (index) => {
    if (competitors.length > 1) {
      setCompetitors(competitors.filter((_, i) => i !== index));
    }
  };

  const updateCompetitor = (index, value) => {
    const updated = [...competitors];
    updated[index] = value;
    setCompetitors(updated);
  };

  const handleSubmit = async () => {
    setError('');
    const validCompetitors = competitors.filter((c) => c.trim());
    if (!brandName.trim()) {
      setError('Brand name is required');
      return;
    }
    if (validCompetitors.length < 1) {
      setError('Add at least 1 competitor');
      return;
    }

    setLoading(true);
    try {
      const res = await campaignAPI.create({
        brand_name: brandName.trim(),
        competitors: validCompetitors,
        industry: industry.trim() || null,
      });
      navigate(`/campaign/${res.data.id}/prompts`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create campaign');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="page-container">
        <div className="new-campaign-wrapper">
          {/* Step Indicator */}
          <div className="steps-indicator">
            {[1, 2, 3].map((s) => (
              <div key={s} className={`step-dot ${step >= s ? 'active' : ''}`}>
                <div className="dot" />
                <span>{s === 1 ? 'Brand' : s === 2 ? 'Competitors' : 'Industry'}</span>
              </div>
            ))}
            <div className="step-line" />
            <div
              className="step-line-fill"
              style={{ width: `${((step - 1) / 2) * 100}%` }}
            />
          </div>

          <div className="new-campaign-card glass-card animate-fade-in">
            {error && <div className="auth-error" style={{ marginBottom: 20, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--accent-danger)', padding: '10px 16px', borderRadius: 'var(--radius-md)', fontSize: '13px' }}>{error}</div>}

            {/* Step 1: Brand Name */}
            {step === 1 && (
              <div className="step-content animate-fade-in">
                <div className="step-icon">
                  <Building2 size={28} />
                </div>
                <h2>What brand are you analyzing?</h2>
                <p className="step-desc">Enter the brand name you want to track across AI search engines</p>
                <div className="input-group" style={{ marginBottom: 0 }}>
                  <input
                    type="text"
                    className="input-field input-large"
                    placeholder="e.g., Notion, Nike, Shopify..."
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    autoFocus
                    onKeyDown={(e) => e.key === 'Enter' && brandName.trim() && setStep(2)}
                  />
                </div>
                <button
                  className="btn btn-primary btn-lg step-next"
                  disabled={!brandName.trim()}
                  onClick={() => setStep(2)}
                >
                  Next
                  <ArrowRight size={18} />
                </button>
              </div>
            )}

            {/* Step 2: Competitors */}
            {step === 2 && (
              <div className="step-content animate-fade-in">
                <div className="step-icon">
                  <Users size={28} />
                </div>
                <h2>Who are the competitors?</h2>
                <p className="step-desc">Add 1-6 competitors for <strong>{brandName}</strong></p>

                <div className="competitors-list">
                  {competitors.map((comp, i) => (
                    <div key={i} className="competitor-row">
                      <input
                        type="text"
                        className="input-field"
                        placeholder={`Competitor ${i + 1}`}
                        value={comp}
                        onChange={(e) => updateCompetitor(i, e.target.value)}
                        autoFocus={i === competitors.length - 1}
                      />
                      {competitors.length > 1 && (
                        <button className="btn btn-ghost btn-sm" onClick={() => removeCompetitor(i)}>
                          <X size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {competitors.length < 6 && (
                  <button className="btn btn-secondary btn-sm add-competitor" onClick={addCompetitor}>
                    <Plus size={14} />
                    Add Competitor
                  </button>
                )}

                <div className="step-actions">
                  <button className="btn btn-ghost" onClick={() => setStep(1)}>Back</button>
                  <button
                    className="btn btn-primary btn-lg"
                    disabled={!competitors.some((c) => c.trim())}
                    onClick={() => setStep(3)}
                  >
                    Next
                    <ArrowRight size={18} />
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Industry */}
            {step === 3 && (
              <div className="step-content animate-fade-in">
                <div className="step-icon">
                  <Sparkles size={28} />
                </div>
                <h2>Almost there!</h2>
                <p className="step-desc">Optionally, specify the industry for better prompt generation</p>

                <div className="input-group">
                  <input
                    type="text"
                    className="input-field input-large"
                    placeholder="e.g., SaaS, E-commerce, Healthcare... (optional)"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    autoFocus
                  />
                </div>

                <div className="summary-box glass-card">
                  <h4>Campaign Summary</h4>
                  <div className="summary-row">
                    <span className="summary-label">Brand:</span>
                    <span className="summary-value">{brandName}</span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-label">Competitors:</span>
                    <span className="summary-value">{competitors.filter((c) => c.trim()).join(', ')}</span>
                  </div>
                  {industry && (
                    <div className="summary-row">
                      <span className="summary-label">Industry:</span>
                      <span className="summary-value">{industry}</span>
                    </div>
                  )}
                </div>

                <div className="step-actions">
                  <button className="btn btn-ghost" onClick={() => setStep(2)}>Back</button>
                  <button
                    className="btn btn-primary btn-lg"
                    onClick={handleSubmit}
                    disabled={loading}
                  >
                    <Sparkles size={18} />
                    {loading ? 'Creating...' : 'Create & Generate Prompts'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .new-campaign-wrapper {
          max-width: 600px;
          margin: 0 auto;
          padding-top: 20px;
        }
        .steps-indicator {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 40px;
          position: relative;
          padding: 0 40px;
        }
        .step-line {
          position: absolute;
          top: 12px;
          left: 60px;
          right: 60px;
          height: 2px;
          background: var(--border-color);
          z-index: 0;
        }
        .step-line-fill {
          position: absolute;
          top: 12px;
          left: 60px;
          height: 2px;
          background: var(--gradient-primary);
          z-index: 1;
          transition: width var(--transition-slow);
        }
        .step-dot {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          z-index: 2;
        }
        .step-dot .dot {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: var(--bg-secondary);
          border: 2px solid var(--border-color);
          transition: all var(--transition-base);
        }
        .step-dot.active .dot {
          border-color: var(--accent-primary);
          background: var(--accent-primary);
          box-shadow: 0 0 12px rgba(99, 102, 241, 0.4);
        }
        .step-dot span {
          font-size: 11px;
          color: var(--text-muted);
          font-weight: 500;
        }
        .step-dot.active span {
          color: var(--text-primary);
        }
        .new-campaign-card {
          padding: 40px;
        }
        .step-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
        }
        .step-icon {
          display: flex;
          padding: 16px;
          border-radius: var(--radius-lg);
          background: rgba(99, 102, 241, 0.1);
          color: var(--accent-primary);
          margin-bottom: 20px;
        }
        .step-content h2 {
          font-size: 24px;
          font-weight: 700;
          margin-bottom: 8px;
        }
        .step-desc {
          color: var(--text-secondary);
          font-size: 14px;
          margin-bottom: 28px;
        }
        .step-content .input-group {
          width: 100%;
        }
        .input-large {
          font-size: 16px;
          padding: 14px 18px;
          text-align: center;
        }
        .step-next {
          margin-top: 20px;
        }
        .competitors-list {
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin-bottom: 12px;
        }
        .competitor-row {
          display: flex;
          gap: 8px;
        }
        .add-competitor {
          margin-bottom: 24px;
        }
        .step-actions {
          display: flex;
          justify-content: space-between;
          width: 100%;
          margin-top: 24px;
          gap: 12px;
        }
        .summary-box {
          width: 100%;
          padding: 20px;
          margin-bottom: 0;
          text-align: left;
        }
        .summary-box h4 {
          font-size: 14px;
          font-weight: 600;
          margin-bottom: 12px;
          color: var(--text-secondary);
        }
        .summary-row {
          display: flex;
          justify-content: space-between;
          padding: 6px 0;
          font-size: 14px;
        }
        .summary-label {
          color: var(--text-muted);
        }
        .summary-value {
          font-weight: 600;
        }
      `}</style>
    </>
  );
}
