import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';
import {
  Target, TrendingUp, Globe, Zap, Newspaper, PenTool,
  Star, Layers, ExternalLink, Download,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { analysisAPI } from '../services/api';

const CHART_COLORS = ['#6366f1', '#a855f7', '#06b6d4', '#22c55e', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#14b8a6', '#f97316'];

const ICON_MAP = {
  target: Target,
  layers: Layers,
  newspaper: Newspaper,
  'pen-tool': PenTool,
  star: Star,
  zap: Zap,
};

const CUSTOM_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(18, 18, 26, 0.95)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: '12px',
  padding: '12px 16px',
  fontSize: '13px',
  color: '#f0f0f5',
  boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
};

export default function ReportPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    try {
      const res = await analysisAPI.report(id);
      setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="page-container">
          <div className="skeleton" style={{ height: 40, width: 300, marginBottom: 32 }} />
          <div className="report-grid">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton" style={{ height: 300 }} />
            ))}
          </div>
        </div>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <Navbar />
        <div className="page-container">
          <h1 className="page-title">No Report Available</h1>
          <p className="page-subtitle">Run the analysis first to generate a report.</p>
        </div>
      </>
    );
  }

  const { campaign, report } = data;
  const topCitations = report.top_citations || [];
  const shareOfVoice = report.share_of_voice || {};
  const sourceCategories = report.source_categories || {};
  const llmComparison = report.llm_comparison || {};
  const recommendations = report.recommendations || [];
  const visibility = report.brand_visibility || {};

  // Chart data transformations
  const citationBarData = topCitations.slice(0, 15).map((c) => ({
    domain: c.domain.length > 20 ? c.domain.substring(0, 20) + '...' : c.domain,
    fullDomain: c.domain,
    count: c.count,
    percentage: c.percentage,
  }));

  const sovPieData = Object.entries(shareOfVoice).slice(0, 10).map(([domain, pct]) => ({
    name: domain.length > 18 ? domain.substring(0, 18) + '...' : domain,
    value: pct,
  }));

  const categoryPieData = Object.entries(sourceCategories)
    .filter(([, v]) => v > 0)
    .map(([cat, count]) => ({
      name: cat.charAt(0).toUpperCase() + cat.slice(1),
      value: count,
    }));

  const llmRadarData = (() => {
    const allDomains = new Set();
    Object.values(llmComparison).forEach((llm) => {
      (llm.top_domains || []).slice(0, 5).forEach((d) => allDomains.add(d.domain));
    });
    return Array.from(allDomains).slice(0, 8).map((domain) => {
      const entry = { domain: domain.length > 15 ? domain.substring(0, 15) + '...' : domain };
      Object.entries(llmComparison).forEach(([llmName, llmData]) => {
        const found = (llmData.top_domains || []).find((d) => d.domain === domain);
        entry[llmName] = found ? found.count : 0;
      });
      return entry;
    });
  })();

  const escapeHtml = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const handleDownloadReport = () => {
    const slug = (campaign.brand_name || 'brand').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const generatedAt = report.created_at ? new Date(report.created_at).toLocaleString() : new Date().toLocaleString();

    const citationRows = topCitations
      .map(
        (c, i) => `<tr>
          <td>#${i + 1}</td>
          <td><strong>${escapeHtml(c.domain)}</strong></td>
          <td>${c.count}</td>
          <td>${c.percentage}%</td>
          <td>${escapeHtml((c.appears_in_llms || []).join(', '))}</td>
          <td>${(c.urls || []).slice(0, 2).map((u) => `<a href="${escapeHtml(u)}">${escapeHtml(u)}</a>`).join('<br/>')}</td>
        </tr>`
      )
      .join('');

    const llmRows = Object.entries(llmComparison)
      .map(
        ([llm, info]) => `<tr>
          <td><strong>${escapeHtml(llm)}</strong></td>
          <td>${info.total_citations || 0}</td>
          <td>${info.unique_domains || 0}</td>
          <td>${escapeHtml((info.top_domains || []).slice(0, 5).map((d) => `${d.domain} (${d.count})`).join(', '))}</td>
        </tr>`
      )
      .join('');

    const recCards = recommendations
      .map(
        (r) => `<div class="rec-card">
          <div class="rec-head"><strong>${escapeHtml(r.title)}</strong> <span class="pill">${escapeHtml(r.priority || 'medium')}</span></div>
          <p>${escapeHtml(r.description)}</p>
        </div>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>GEO Report — ${escapeHtml(campaign.brand_name)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; max-width: 1000px; margin: 32px auto; padding: 0 20px; line-height: 1.5; }
  h1 { margin-bottom: 4px; }
  .subtitle { color: #475569; margin-bottom: 24px; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 28px; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px; background: #f8fafc; }
  .kpi-val { font-size: 26px; font-weight: 800; display: block; }
  .kpi-lbl { font-size: 12px; color: #64748b; text-transform: uppercase; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0 28px; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-size: 12px; text-transform: uppercase; }
  .rec-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; margin-bottom: 10px; background: #f8fafc; }
  .rec-head { display: flex; justify-content: space-between; margin-bottom: 4px; }
  .pill { font-size: 11px; text-transform: uppercase; padding: 2px 8px; border-radius: 999px; background: #e0e7ff; color: #3730a3; }
</style>
</head>
<body>
  <h1>GEO Analysis Report — ${escapeHtml(campaign.brand_name)}</h1>
  <div class="subtitle">Competitors: ${escapeHtml((campaign.competitors || []).join(', '))} | Industry: ${escapeHtml(campaign.industry || 'General')} | Generated: ${escapeHtml(generatedAt)}</div>
  <div class="kpis">
    <div class="kpi"><span class="kpi-val">${report.total_citations || 0}</span><span class="kpi-lbl">Total Citations</span></div>
    <div class="kpi"><span class="kpi-val">${visibility.total_unique_sources || 0}</span><span class="kpi-lbl">Unique Sources</span></div>
    <div class="kpi"><span class="kpi-val">${report.total_responses || 0}</span><span class="kpi-lbl">LLM Responses</span></div>
    <div class="kpi"><span class="kpi-val">${visibility.source_diversity_score || 0}/100</span><span class="kpi-lbl">Diversity Score</span></div>
  </div>
  <h2>Top Cited Domains</h2>
  <table><thead><tr><th>Rank</th><th>Domain</th><th>Citations</th><th>Share</th><th>AI Engines</th><th>Sample URLs</th></tr></thead><tbody>${citationRows}</tbody></table>
  <h2>Cross-LLM Comparison</h2>
  <table><thead><tr><th>AI Engine</th><th>Total Citations</th><th>Unique Domains</th><th>Top Domains</th></tr></thead><tbody>${llmRows}</tbody></table>
  <h2>Actionable Playbooks &amp; Recommendations</h2>
  ${recCards || '<p>No recommendations available.</p>'}
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-geo-report.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <Navbar />
      <div className="page-container">
        <div className="report-header animate-fade-in">
          <div>
            <h1 className="page-title">GEO Analysis Report</h1>
            <p className="page-subtitle">
              {campaign.brand_name} vs. {campaign.competitors?.join(', ')}
            </p>
          </div>
          <div className="report-meta" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span className="badge badge-success">Completed</span>
            <button className="btn btn-primary" onClick={handleDownloadReport}>
              <Download size={16} />
              Download Report
            </button>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="stats-grid animate-fade-in">
          <div className="glass-card stat-card">
            <div className="stat-icon" style={{ background: 'rgba(99,102,241,0.1)', color: '#6366f1' }}>
              <Globe size={22} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{report.total_citations}</span>
              <span className="stat-label">Total Citations</span>
            </div>
          </div>
          <div className="glass-card stat-card">
            <div className="stat-icon" style={{ background: 'rgba(34,197,94,0.1)', color: '#22c55e' }}>
              <TrendingUp size={22} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{visibility.total_unique_sources || 0}</span>
              <span className="stat-label">Unique Sources</span>
            </div>
          </div>
          <div className="glass-card stat-card">
            <div className="stat-icon" style={{ background: 'rgba(245,158,11,0.1)', color: '#f59e0b' }}>
              <Target size={22} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{report.total_responses}</span>
              <span className="stat-label">LLM Responses</span>
            </div>
          </div>
          <div className="glass-card stat-card">
            <div className="stat-icon" style={{ background: 'rgba(168,85,247,0.1)', color: '#a855f7' }}>
              <Zap size={22} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{visibility.avg_citations_per_response || 0}</span>
              <span className="stat-label">Avg Citations/Response</span>
            </div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="report-grid">
          {/* Top Cited Domains */}
          {citationBarData.length > 0 && (
            <div className="glass-card chart-card full-width animate-fade-in">
              <h3 className="chart-title">🏆 Top Cited Domains</h3>
              <p className="chart-desc">Most frequently cited sources across all AI engines</p>
              <div className="chart-container" style={{ height: 400 }}>
                <ResponsiveContainer>
                  <BarChart data={citationBarData} layout="vertical" margin={{ left: 20, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis type="number" stroke="#55556a" fontSize={12} />
                    <YAxis dataKey="domain" type="category" stroke="#55556a" fontSize={11} width={150} />
                    <Tooltip
                      contentStyle={CUSTOM_TOOLTIP_STYLE}
                      formatter={(value) => [value, 'Citations']}
                      labelFormatter={(label) => `Source: ${label}`}
                    />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]} maxBarSize={28}>
                      {citationBarData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Share of Voice Pie */}
          {sovPieData.length > 0 && (
            <div className="glass-card chart-card animate-fade-in">
              <h3 className="chart-title">📊 Share of Voice</h3>
              <p className="chart-desc">Citation distribution across top sources</p>
              <div className="chart-container" style={{ height: 320 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={sovPieData}
                      cx="50%"
                      cy="50%"
                      outerRadius={110}
                      innerRadius={55}
                      paddingAngle={2}
                      dataKey="value"
                      label={({ name, value }) => `${name} (${value}%)`}
                      labelLine={false}
                    >
                      {sovPieData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={CUSTOM_TOOLTIP_STYLE}
                      formatter={(value) => [`${value}%`, 'Share']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Source Categories Pie */}
          {categoryPieData.length > 0 && (
            <div className="glass-card chart-card animate-fade-in">
              <h3 className="chart-title">📁 Source Categories</h3>
              <p className="chart-desc">Types of sources cited by AI engines</p>
              <div className="chart-container" style={{ height: 320 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={categoryPieData}
                      cx="50%"
                      cy="50%"
                      outerRadius={110}
                      innerRadius={55}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {categoryPieData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Legend
                      verticalAlign="bottom"
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: 12, color: '#8888a0' }}
                    />
                    <Tooltip
                      contentStyle={CUSTOM_TOOLTIP_STYLE}
                      formatter={(value) => [value, 'Citations']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* LLM Comparison Radar */}
          {llmRadarData.length > 0 && (
            <div className="glass-card chart-card full-width animate-fade-in">
              <h3 className="chart-title">🔄 LLM Citation Comparison</h3>
              <p className="chart-desc">How different AI engines cite different sources</p>
              <div className="chart-container" style={{ height: 400 }}>
                <ResponsiveContainer>
                  <RadarChart data={llmRadarData}>
                    <PolarGrid stroke="rgba(255,255,255,0.08)" />
                    <PolarAngleAxis dataKey="domain" stroke="#8888a0" fontSize={11} />
                    <PolarRadiusAxis stroke="#55556a" fontSize={10} />
                    {Object.keys(llmComparison).map((llmName, i) => (
                      <Radar
                        key={llmName}
                        name={llmName}
                        dataKey={llmName}
                        stroke={CHART_COLORS[i]}
                        fill={CHART_COLORS[i]}
                        fillOpacity={0.15}
                        strokeWidth={2}
                      />
                    ))}
                    <Legend
                      wrapperStyle={{ fontSize: 12, color: '#8888a0' }}
                      iconType="circle"
                      iconSize={8}
                    />
                    <Tooltip contentStyle={CUSTOM_TOOLTIP_STYLE} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* LLM Breakdown Cards */}
          <div className="glass-card chart-card full-width animate-fade-in">
            <h3 className="chart-title">📋 Per-LLM Breakdown</h3>
            <p className="chart-desc">Citation statistics for each AI engine</p>
            <div className="llm-breakdown-grid">
              {Object.entries(llmComparison).map(([llmName, llmData]) => (
                <div key={llmName} className="llm-breakdown-card glass-card">
                  <h4>{llmName}</h4>
                  <div className="llm-metric">
                    <span className="metric-value">{llmData.total_citations}</span>
                    <span className="metric-label">citations</span>
                  </div>
                  <div className="llm-metric">
                    <span className="metric-value">{llmData.unique_domains}</span>
                    <span className="metric-label">unique sources</span>
                  </div>
                  <div className="llm-top-sources">
                    {(llmData.top_domains || []).slice(0, 3).map((d, i) => (
                      <div key={i} className="top-source-row">
                        <span className="source-rank">#{i + 1}</span>
                        <span className="source-domain">{d.domain}</span>
                        <span className="source-count">{d.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recommendations */}
        {recommendations.length > 0 && (
          <div className="recommendations-section animate-fade-in">
            <h2 className="section-title">💡 Recommendations</h2>
            <p className="section-desc">Actionable insights to improve your AI search visibility</p>
            <div className="reco-grid">
              {recommendations.map((rec, i) => {
                const IconComp = ICON_MAP[rec.icon] || Zap;
                return (
                  <div key={i} className="glass-card reco-card">
                    <div className={`reco-priority badge badge-${rec.priority === 'high' ? 'danger' : 'warning'}`}>
                      {rec.priority}
                    </div>
                    <div className="reco-icon">
                      <IconComp size={24} />
                    </div>
                    <h4>{rec.title}</h4>
                    <p>{rec.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Top Citations Table */}
        {topCitations.length > 0 && (
          <div className="glass-card citations-table-card animate-fade-in">
            <h3 className="chart-title">📑 All Cited Sources</h3>
            <p className="chart-desc">Complete list of domains cited across all AI engine responses</p>
            <div className="table-wrapper">
              <table className="citations-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Domain</th>
                    <th>Citations</th>
                    <th>Share</th>
                    <th>AI Engines</th>
                    <th>Links</th>
                  </tr>
                </thead>
                <tbody>
                  {topCitations.map((cit, i) => (
                    <tr key={i}>
                      <td className="rank">{i + 1}</td>
                      <td className="domain-cell">
                        <Globe size={14} />
                        {cit.domain}
                      </td>
                      <td className="count-cell">{cit.count}</td>
                      <td>
                        <div className="share-bar">
                          <div className="share-fill" style={{ width: `${cit.percentage}%` }} />
                          <span>{cit.percentage}%</span>
                        </div>
                      </td>
                      <td>
                        <div className="engine-tags">
                          {(cit.appears_in_llms || []).map((llm) => (
                            <span key={llm} className="engine-tag">{llm}</span>
                          ))}
                        </div>
                      </td>
                      <td>
                        {(cit.urls || []).slice(0, 2).map((url, j) => (
                          <a key={j} href={url} target="_blank" rel="noopener noreferrer" className="url-link">
                            <ExternalLink size={12} />
                          </a>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <style>{`
        .report-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 28px;
        }
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
          margin-bottom: 28px;
        }
        .stat-card {
          padding: 20px;
          display: flex;
          align-items: center;
          gap: 16px;
        }
        .stat-icon {
          display: flex;
          padding: 12px;
          border-radius: var(--radius-md);
        }
        .stat-value {
          font-size: 28px;
          font-weight: 800;
          font-family: var(--font-display);
          display: block;
        }
        .stat-label {
          font-size: 12px;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .report-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 20px;
          margin-bottom: 32px;
        }
        .chart-card { padding: 24px; }
        .chart-card.full-width { grid-column: 1 / -1; }
        .chart-title {
          font-size: 18px;
          font-weight: 700;
          margin-bottom: 4px;
        }
        .chart-desc {
          font-size: 13px;
          color: var(--text-secondary);
          margin-bottom: 20px;
        }
        .chart-container { width: 100%; }
        .llm-breakdown-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 14px;
        }
        .llm-breakdown-card {
          padding: 18px;
        }
        .llm-breakdown-card h4 {
          font-size: 14px;
          font-weight: 600;
          text-transform: capitalize;
          margin-bottom: 12px;
          color: var(--accent-primary);
        }
        .llm-metric {
          display: flex;
          align-items: baseline;
          gap: 6px;
          margin-bottom: 4px;
        }
        .metric-value {
          font-size: 20px;
          font-weight: 800;
          font-family: var(--font-display);
        }
        .metric-label {
          font-size: 12px;
          color: var(--text-muted);
        }
        .llm-top-sources {
          margin-top: 12px;
          padding-top: 12px;
          border-top: 1px solid var(--border-color);
        }
        .top-source-row {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          padding: 4px 0;
        }
        .source-rank {
          color: var(--text-muted);
          font-weight: 600;
          width: 24px;
        }
        .source-domain { flex: 1; color: var(--text-secondary); }
        .source-count {
          font-weight: 600;
          color: var(--accent-primary);
        }
        .recommendations-section { margin-bottom: 32px; }
        .section-title {
          font-size: 24px;
          font-weight: 800;
          margin-bottom: 4px;
        }
        .section-desc {
          color: var(--text-secondary);
          font-size: 14px;
          margin-bottom: 20px;
        }
        .reco-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 16px;
        }
        .reco-card {
          padding: 24px;
          position: relative;
        }
        .reco-priority {
          position: absolute;
          top: 16px;
          right: 16px;
        }
        .reco-icon {
          display: flex;
          padding: 10px;
          border-radius: var(--radius-md);
          background: rgba(99,102,241,0.1);
          color: var(--accent-primary);
          width: fit-content;
          margin-bottom: 14px;
        }
        .reco-card h4 {
          font-size: 16px;
          font-weight: 700;
          margin-bottom: 8px;
        }
        .reco-card p {
          font-size: 13px;
          color: var(--text-secondary);
          line-height: 1.6;
        }
        .citations-table-card {
          padding: 24px;
          margin-bottom: 40px;
        }
        .table-wrapper { overflow-x: auto; }
        .citations-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }
        .citations-table th {
          text-align: left;
          padding: 10px 14px;
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--text-muted);
          border-bottom: 1px solid var(--border-color);
        }
        .citations-table td {
          padding: 12px 14px;
          border-bottom: 1px solid var(--border-color);
        }
        .citations-table tr:hover td {
          background: var(--bg-glass);
        }
        .rank {
          font-weight: 700;
          color: var(--text-muted);
        }
        .domain-cell {
          display: flex;
          align-items: center;
          gap: 8px;
          font-weight: 600;
        }
        .count-cell {
          font-weight: 700;
          font-size: 15px;
        }
        .share-bar {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .share-fill {
          height: 6px;
          background: var(--gradient-primary);
          border-radius: 3px;
          min-width: 4px;
          max-width: 80px;
        }
        .engine-tags { display: flex; gap: 4px; flex-wrap: wrap; }
        .engine-tag {
          padding: 2px 8px;
          border-radius: var(--radius-full);
          background: var(--bg-glass-strong);
          font-size: 10px;
          text-transform: capitalize;
        }
        .url-link {
          display: inline-flex;
          padding: 4px;
          color: var(--text-muted);
          transition: color var(--transition-fast);
          margin-right: 4px;
        }
        .url-link:hover { color: var(--accent-primary); }
        @media (max-width: 768px) {
          .stats-grid { grid-template-columns: repeat(2, 1fr); }
          .report-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </>
  );
}
