import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Trash2, ChevronRight, BarChart3, Clock, Target } from 'lucide-react';
import Navbar from '../components/Navbar';
import { campaignAPI } from '../services/api';

const STATUS_CONFIG = {
  draft: { label: 'Draft', class: 'badge-warning' },
  prompts_generated: { label: 'Prompts Ready', class: 'badge-info' },
  prompts_selected: { label: 'Ready to Run', class: 'badge-primary' },
  running: { label: 'Running', class: 'badge-warning' },
  analyzing: { label: 'Analyzing', class: 'badge-info' },
  completed: { label: 'Completed', class: 'badge-success' },
  failed: { label: 'Failed', class: 'badge-danger' },
};

export default function DashboardPage() {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadCampaigns();
  }, []);

  const loadCampaigns = async () => {
    try {
      const res = await campaignAPI.list();
      setCampaigns(res.data);
    } catch (err) {
      console.error('Failed to load campaigns:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!confirm('Delete this campaign?')) return;
    try {
      await campaignAPI.delete(id);
      setCampaigns(campaigns.filter((c) => c.id !== id));
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const getNextAction = (campaign) => {
    switch (campaign.status) {
      case 'draft': return { label: 'Generate Prompts', path: `/campaign/${campaign.id}/prompts` };
      case 'prompts_generated': return { label: 'Select Prompts', path: `/campaign/${campaign.id}/prompts` };
      case 'prompts_selected': return { label: 'Run Analysis', path: `/campaign/${campaign.id}/run` };
      case 'running': return { label: 'View Progress', path: `/campaign/${campaign.id}/run` };
      case 'analyzing':
      case 'completed': return { label: 'View Report', path: `/campaign/${campaign.id}/report` };
      default: return { label: 'View', path: `/campaign/${campaign.id}/prompts` };
    }
  };

  return (
    <>
      <Navbar />
      <div className="page-container">
        <div className="dashboard-header">
          <div>
            <h1 className="page-title">Your Campaigns</h1>
            <p className="page-subtitle">Manage your GEO analysis campaigns</p>
          </div>
          <button className="btn btn-primary" onClick={() => navigate('/campaign/new')}>
            <Plus size={18} />
            New Campaign
          </button>
        </div>

        {loading ? (
          <div className="campaign-grid">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass-card campaign-skeleton">
                <div className="skeleton" style={{ height: 20, width: '60%', marginBottom: 12 }} />
                <div className="skeleton" style={{ height: 14, width: '80%', marginBottom: 8 }} />
                <div className="skeleton" style={{ height: 14, width: '40%' }} />
              </div>
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="empty-state animate-fade-in">
            <div className="empty-icon">
              <Target size={48} />
            </div>
            <h3>No campaigns yet</h3>
            <p>Create your first GEO analysis campaign to start<br />tracking your brand's AI visibility</p>
            <button className="btn btn-primary btn-lg" onClick={() => navigate('/campaign/new')}>
              <Plus size={18} />
              Create First Campaign
            </button>
          </div>
        ) : (
          <div className="campaign-grid">
            {campaigns.map((campaign, i) => {
              const status = STATUS_CONFIG[campaign.status] || STATUS_CONFIG.draft;
              const action = getNextAction(campaign);
              return (
                <div
                  key={campaign.id}
                  className={`glass-card campaign-card animate-fade-in stagger-${Math.min(i + 1, 5)}`}
                  onClick={() => navigate(action.path)}
                >
                  <div className="campaign-card-header">
                    <h3 className="campaign-brand">{campaign.brand_name}</h3>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={(e) => handleDelete(campaign.id, e)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="campaign-competitors">
                    vs. {campaign.competitors.join(', ')}
                  </div>

                  <div className="campaign-meta">
                    <span className={`badge ${status.class}`}>{status.label}</span>
                    {campaign.prompt_count > 0 && (
                      <span className="campaign-stat">
                        <Search size={12} />
                        {campaign.selected_prompt_count}/{campaign.prompt_count} prompts
                      </span>
                    )}
                  </div>

                  <div className="campaign-footer">
                    <span className="campaign-date">
                      <Clock size={12} />
                      {new Date(campaign.created_at).toLocaleDateString()}
                    </span>
                    <span className="campaign-action">
                      {action.label}
                      <ChevronRight size={14} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <style>{`
        .dashboard-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          margin-bottom: 32px;
          gap: 16px;
        }
        .campaign-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
          gap: 20px;
        }
        .campaign-card {
          padding: 24px;
          cursor: pointer;
        }
        .campaign-card-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 8px;
        }
        .campaign-brand {
          font-size: 20px;
          font-weight: 700;
        }
        .campaign-competitors {
          color: var(--text-secondary);
          font-size: 13px;
          margin-bottom: 16px;
        }
        .campaign-meta {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 16px;
        }
        .campaign-stat {
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 12px;
          color: var(--text-muted);
        }
        .campaign-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding-top: 12px;
          border-top: 1px solid var(--border-color);
        }
        .campaign-date {
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 12px;
          color: var(--text-muted);
        }
        .campaign-action {
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 13px;
          font-weight: 600;
          color: var(--accent-primary);
        }
        .campaign-skeleton {
          padding: 24px;
          min-height: 160px;
        }
        .empty-state {
          text-align: center;
          padding: 80px 20px;
        }
        .empty-icon {
          display: inline-flex;
          padding: 20px;
          border-radius: var(--radius-xl);
          background: var(--bg-glass);
          color: var(--text-muted);
          margin-bottom: 20px;
        }
        .empty-state h3 {
          font-size: 20px;
          margin-bottom: 8px;
        }
        .empty-state p {
          color: var(--text-secondary);
          margin-bottom: 24px;
          line-height: 1.6;
        }
        @media (max-width: 768px) {
          .dashboard-header { flex-direction: column; }
          .campaign-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </>
  );
}
