import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Play, CheckCircle, XCircle, Clock, Loader, BarChart3 } from 'lucide-react';
import Navbar from '../components/Navbar';
import { scrapingAPI, campaignAPI, analysisAPI } from '../services/api';

const LLM_LABELS = {
  perplexity: { name: 'Perplexity', color: '#22c55e', icon: '🔍' },
  chatgpt: { name: 'ChatGPT', color: '#10a37f', icon: '💬' },
  claude: { name: 'Claude', color: '#d4a574', icon: '🤖' },
  gemini: { name: 'Gemini', color: '#4285f4', icon: '✨' },
  google_aio: { name: 'Google AI Overview', color: '#ea4335', icon: '🌐' },
};

export default function AnalysisRunPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState(null);
  const [status, setStatus] = useState(null);
  const [started, setStarted] = useState(false);
  const [starting, setStarting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const pollRef = useRef(null);

  const pollStatus = useCallback(async () => {
    try {
      const res = await scrapingAPI.status(id);
      setStatus(res.data);
      if (res.data.campaign_status === 'completed' || res.data.campaign_status === 'failed') {
        if (pollRef.current) clearInterval(pollRef.current);
      }
      if (res.data.campaign_status === 'analyzing' && res.data.pending === 0) {
        if (pollRef.current) clearInterval(pollRef.current);
      }
    } catch (err) {
      console.error(err);
    }
  }, [id]);

  const loadCampaign = useCallback(async () => {
    try {
      const res = await campaignAPI.get(id);
      setCampaign(res.data);
      if (['running', 'analyzing', 'completed'].includes(res.data.status)) {
        setStarted(true);
        pollStatus();
        pollRef.current = setInterval(pollStatus, 3000);
      }
    } catch (err) {
      console.error(err);
    }
  }, [id, pollStatus]);

  useEffect(() => {
    loadCampaign();
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [loadCampaign]);

  const handleStart = async () => {
    setStarting(true);
    try {
      await scrapingAPI.run(id);
      setStarted(true);
      pollStatus();
      pollRef.current = setInterval(pollStatus, 3000);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to start');
    } finally {
      setStarting(false);
    }
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      await analysisAPI.analyze(id);
      navigate(`/campaign/${id}/report`);
    } catch (err) {
      alert(err.response?.data?.detail || 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const isComplete = status && (status.campaign_status === 'analyzing' || status.campaign_status === 'completed') && status.pending === 0;

  return (
    <>
      <Navbar />
      <div className="page-container">
        <div className="run-header">
          <div>
            <h1 className="page-title">Analysis Progress</h1>
            <p className="page-subtitle">{campaign?.brand_name} — Running prompts across AI engines</p>
          </div>
        </div>

        {!started ? (
          <div className="glass-card run-start-card animate-fade-in">
            <Play size={48} className="run-start-icon" />
            <h2>Ready to Run</h2>
            <p>Your selected prompts will be sent to all 5 AI engines. This may take several minutes.</p>
            <div className="llm-preview">
              {Object.entries(LLM_LABELS).map(([key, llm]) => (
                <div key={key} className="llm-chip">
                  <span>{llm.icon}</span>
                  <span>{llm.name}</span>
                </div>
              ))}
            </div>
            <button className="btn btn-primary btn-lg" onClick={handleStart} disabled={starting}>
              <Play size={18} />
              {starting ? 'Starting...' : 'Start Analysis'}
            </button>
          </div>
        ) : (
          <div className="run-progress animate-fade-in">
            {/* Overall Progress */}
            <div className="glass-card overall-progress">
              <div className="overall-header">
                <h3>Overall Progress</h3>
                <span className="overall-percent">{status?.progress_percent?.toFixed(0) || 0}%</span>
              </div>
              <div className="progress-bar" style={{ height: 8 }}>
                <div
                  className="progress-bar-fill"
                  style={{ width: `${status?.progress_percent || 0}%` }}
                />
              </div>
              <div className="overall-stats">
                <div className="stat">
                  <CheckCircle size={14} color="var(--accent-success)" />
                  <span>{status?.completed || 0} completed</span>
                </div>
                <div className="stat">
                  <XCircle size={14} color="var(--accent-danger)" />
                  <span>{status?.failed || 0} failed</span>
                </div>
                <div className="stat">
                  <Clock size={14} color="var(--text-muted)" />
                  <span>{status?.pending || 0} pending</span>
                </div>
              </div>
            </div>

            {/* Per-LLM Progress */}
            <div className="llm-progress-grid">
              {Object.entries(LLM_LABELS).map(([key, llm]) => {
                const llmStatus = status?.llm_status?.[key] || { completed: 0, failed: 0, pending: 0, total: 0 };
                const percent = llmStatus.total > 0
                  ? ((llmStatus.completed + llmStatus.failed) / llmStatus.total * 100)
                  : 0;
                const isDone = llmStatus.total > 0 && llmStatus.pending === 0;

                return (
                  <div key={key} className={`glass-card llm-card ${isDone ? 'done' : ''}`}>
                    <div className="llm-card-header">
                      <span className="llm-icon">{llm.icon}</span>
                      <span className="llm-name">{llm.name}</span>
                      {isDone ? (
                        <CheckCircle size={16} color="var(--accent-success)" />
                      ) : llmStatus.total > 0 ? (
                        <Loader size={16} className="spin" color={llm.color} />
                      ) : (
                        <Clock size={16} color="var(--text-muted)" />
                      )}
                    </div>
                    <div className="progress-bar">
                      <div
                        className="progress-bar-fill"
                        style={{
                          width: `${percent}%`,
                          background: llm.color,
                        }}
                      />
                    </div>
                    <div className="llm-stats">
                      <span>{llmStatus.completed}/{llmStatus.total} done</span>
                      {llmStatus.failed > 0 && (
                        <span style={{ color: 'var(--accent-danger)' }}>
                          {llmStatus.failed} failed
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Action button */}
            {isComplete && (
              <div className="run-complete animate-fade-in">
                <div className="glass-card complete-card">
                  <CheckCircle size={40} color="var(--accent-success)" />
                  <h3>Scraping Complete!</h3>
                  <p>
                    {status?.completed || 0} responses collected with citations.
                    Ready to generate the analysis report.
                  </p>
                  <button
                    className="btn btn-primary btn-lg"
                    onClick={handleAnalyze}
                    disabled={analyzing}
                  >
                    <BarChart3 size={18} />
                    {analyzing ? 'Analyzing...' : 'Generate Report'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <style>{`
        .run-header { margin-bottom: 32px; }
        .run-start-card {
          text-align: center;
          padding: 60px 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
        }
        .run-start-icon { color: var(--accent-primary); }
        .run-start-card h2 { font-size: 24px; }
        .run-start-card p { color: var(--text-secondary); max-width: 500px; }
        .llm-preview {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          justify-content: center;
          margin: 8px 0 16px;
        }
        .llm-chip {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          border-radius: var(--radius-full);
          background: var(--bg-glass);
          border: 1px solid var(--border-color);
          font-size: 13px;
        }
        .overall-progress { padding: 24px; margin-bottom: 20px; }
        .overall-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
        }
        .overall-header h3 { font-size: 16px; font-weight: 600; }
        .overall-percent {
          font-size: 24px;
          font-weight: 800;
          background: var(--gradient-primary);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        .overall-stats {
          display: flex;
          gap: 20px;
          margin-top: 12px;
        }
        .stat {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          color: var(--text-secondary);
        }
        .llm-progress-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
          gap: 14px;
          margin-bottom: 24px;
        }
        .llm-card { padding: 18px; }
        .llm-card.done { border-color: rgba(34, 197, 94, 0.2); }
        .llm-card-header {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 12px;
        }
        .llm-icon { font-size: 18px; }
        .llm-name { flex: 1; font-size: 14px; font-weight: 600; }
        .llm-stats {
          display: flex;
          justify-content: space-between;
          margin-top: 8px;
          font-size: 12px;
          color: var(--text-muted);
        }
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .run-complete { margin-top: 8px; }
        .complete-card {
          text-align: center;
          padding: 40px 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
        }
        .complete-card h3 { font-size: 20px; }
        .complete-card p { color: var(--text-secondary); max-width: 400px; }
      `}</style>
    </>
  );
}
