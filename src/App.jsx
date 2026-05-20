import { useState, useCallback } from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import { fetchProperty, fetchValueAndComps, fetchRentEstimate, filterComps } from './rentcast'
import { COST_DB, scaledCost, estimateClosingCosts, SQFT_REF } from './costDb'

const fmt = n => '$' + Math.round(n || 0).toLocaleString()
const fmtPct = n => Math.round(n || 0) + '%'
const fmtK = n => { const v = Math.round(n || 0); return v >= 1000 ? '$' + (v/1000).toFixed(0) + 'k' : fmt(v) }

const STEPS = ['1 · Property', '2 · Comps & ARV', '3 · Rehab', '4 · Deal Math']

function YearFlags({ year }) {
  if (!year) return null
  const flags = []
  if (year <= 1978) flags.push({ t: 'Lead paint (pre-1978)', c: 'flag-danger' })
  if (year <= 1950) flags.push({ t: 'Knob & tube risk', c: 'flag-danger' })
  if (new Date().getFullYear() - year >= 20) flags.push({ t: 'HVAC likely end-of-life', c: 'flag-warn' })
  if (new Date().getFullYear() - year >= 25) flags.push({ t: 'Roof age concern', c: 'flag-warn' })
  if (year <= 1980) flags.push({ t: 'Galvanized pipe possible', c: 'flag-warn' })
  if (year >= 2000) flags.push({ t: 'Newer construction', c: 'flag-ok' })
  if (!flags.length) return null
  return <div className="flags">{flags.map((f, i) => <span key={i} className={`flag ${f.c}`}>{f.t}</span>)}</div>
}

export default function App() {
  const [step, setStep] = useState(0)
  const [done, setDone] = useState([])

  // Property
  const [street, setStreet] = useState('')
  const [city, setCity] = useState('Baltimore')
  const [stateAbbr, setStateAbbr] = useState('MD')
  const [purchasePrice, setPurchasePrice] = useState('')
  const [loanType, setLoanType] = useState('cash')
  const [desiredProfit, setDesiredProfit] = useState('30000')
  const [propLoading, setPropLoading] = useState(false)
  const [propData, setPropData] = useState(null)
  const [valueData, setValueData] = useState(null)
  const [rentData, setRentData] = useState(null)
  const [propError, setPropError] = useState('')

  // Closing costs
  const [closingCosts, setClosingCosts] = useState(null)
  const [closingOverride, setClosingOverride] = useState('')

  // Comps
  const [allComps, setAllComps] = useState([])
  const [selectedComps, setSelectedComps] = useState([])
  const [arvOverride, setArvOverride] = useState('')
  const [arvAdj, setArvAdj] = useState('0')

  // Rehab
  const [sqft, setSqft] = useState(1500)
  const [rooms, setRooms] = useState([])
  const [notes, setNotes] = useState('')
  const [propType, setPropType] = useState('Rowhouse / Townhouse')
  const [strategy, setStrategy] = useState('Flip (resale)')
  const [rehabLoading, setRehabLoading] = useState(false)
  const [rehabEst, setRehabEst] = useState(null)

  // Deal
  const [holdingMonths, setHoldingMonths] = useState(6)
  const [holdingPerMonth, setHoldingPerMonth] = useState(1500)
  const [agentCommission, setAgentCommission] = useState(5)
  const [sellerClosing, setSellerClosing] = useState(1)

  const markDone = (i) => setDone(prev => prev.includes(i) ? prev : [...prev, i])

  const goStep = (i) => {
    if (i > 0 && !done.includes(0) && i !== 0) return
    setStep(i)
  }

  // Lookup
  const lookup = async () => {
    if (!street.trim()) { setPropError('Enter a street address'); return }
    setPropLoading(true); setPropError(''); setPropData(null); setValueData(null)
    try {
      const [prop, val] = await Promise.all([
        fetchProperty(street, city, stateAbbr),
        fetchValueAndComps(street, city, stateAbbr)
      ])
      setPropData(prop)
      setValueData(val)
      if (prop?.squareFootage) setSqft(Math.min(4000, Math.max(500, prop.squareFootage)))
      const rawComps = val?.comparables || []
      const filtered = filterComps(rawComps, 180, 0.5)
      const comps = filtered.length > 0 ? filtered : rawComps.slice(0, 10)
      setAllComps(comps)
      setSelectedComps(comps.map((_, i) => i))
      const cc = estimateClosingCosts(parseFloat(purchasePrice) || 0, loanType)
      setClosingCosts(cc)
      try { const r = await fetchRentEstimate(street, city, stateAbbr, prop?.bedrooms, prop?.bathrooms, prop?.squareFootage); setRentData(r) } catch (_) {}
      markDone(0); setStep(1)
    } catch (e) { setPropError(e.message) }
    setPropLoading(false)
  }

  const toggleComp = (i) => setSelectedComps(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i])
  const togRoom = (r) => setRooms(prev => prev.includes(r) ? prev.filter(x => x !== r) : [...prev, r])

  const calcARV = () => {
    const override = parseFloat(arvOverride)
    const adj = (parseFloat(arvAdj) || 0) / 100
    if (override > 0) return Math.round(override * (1 + adj))
    if (selectedComps.length === 0) return 0
    const prices = selectedComps.map(i => allComps[i]?.price).filter(Boolean)
    const ppsfs = selectedComps.map(i => { const c = allComps[i]; return c?.price && c?.squareFootage ? c.price / c.squareFootage : null }).filter(Boolean)
    let base = 0
    if (ppsfs.length > 0 && sqft > 0) base = (ppsfs.reduce((a, b) => a + b, 0) / ppsfs.length) * sqft
    else if (prices.length > 0) base = prices.reduce((a, b) => a + b, 0) / prices.length
    return Math.round(base * (1 + adj))
  }

  const arv = calcARV()
  const purchase = parseFloat(purchasePrice) || 0
  const effectiveClosing = closingOverride ? parseFloat(closingOverride) || 0 : (closingCosts?.total || 0)
  const rehabMid = rehabEst?.total_mid || 0
  const holdingTotal = holdingPerMonth * holdingMonths
  const sellingCosts = Math.round(arv * (agentCommission + sellerClosing) / 100)
  const totalIn = purchase + effectiveClosing + rehabMid
  const allIn = totalIn + holdingTotal + sellingCosts
  const flipProfit = arv - allIn
  const roi = totalIn > 0 ? (flipProfit / totalIn) * 100 : 0
  const mao = Math.round(arv * 0.70 - rehabMid)
  const equity = arv - totalIn

  const profitClass = flipProfit >= parseFloat(desiredProfit || 0) ? 'profit' : flipProfit >= 0 ? 'neutral' : 'loss'

  // Holding time chart data
  const holdingChartData = Array.from({ length: 13 }, (_, i) => {
    const months = i + 1
    const totalCost = totalIn + (holdingPerMonth * months) + sellingCosts
    const profit = arv - totalCost
    return { months: `${months}mo`, profit: Math.round(profit) }
  })

  // Rehab AI analysis
  const runRehab = async () => {
    if (!notes && rooms.length === 0) { alert('Enter walkthrough notes or select rooms'); return }
    setRehabLoading(true); setRehabEst(null)
    const dbStr = Object.entries(COST_DB).map(([k, v]) => {
      const s = scaledCost(v, sqft)
      return `${k}: ${v.label} [${v.scale}] low=${fmt(s.low)} mid=${fmt(s.mid)} high=${fmt(s.high)} src="${v.src}"`
    }).join('\n')
    const prompt = `You are a rehab cost estimator for a Baltimore real estate investor. Property is ${sqft.toLocaleString()} sqft. Year built: ${propData?.yearBuilt || 'unknown'}. Costs already scaled to this sqft — use provided values directly.
Property: ${propType}, ${sqft.toLocaleString()} sqft
Strategy: ${strategy}
Rooms: ${rooms.join(', ') || 'not specified'}
Notes: ${notes || 'none'}
Scaled cost database for ${sqft.toLocaleString()} sqft:
${dbStr}
Return ONLY valid JSON: {"scope_items":[{"key":"db_key","label":"Name","estimated_cost":12000,"low":9000,"high":16000,"scale_type":"fixed","confidence":"high","note":"why","source":"..."}],"clarifying_questions":["q1"],"total_mid":55000,"total_low":44000,"total_high":72000,"contingency":8250,"flags":["risk"],"confidence_overall":65,"sqft_note":"one sentence"}`
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'claude-sonnet-4-20250514', max_tokens: 1200, messages: [{ role: 'user', content: prompt }] })
      })
      const data = await res.json()
      const text = data.content.map(b => b.text || '').join('')
      const est = JSON.parse(text.replace(/```json|```/g, '').trim())
      setRehabEst(est); markDone(2); setStep(3)
    } catch (e) { alert('Rehab analysis failed: ' + e.message) }
    setRehabLoading(false)
  }

  const scMap = { direct: 'st-direct', partial: 'st-partial', fixed: 'st-fixed' }

  return (
    <div className="app">
      <header className="header">
        <div className="header-brand">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          <h1>Deal Analyzer</h1>
        </div>
        <span className="header-badge">Baltimore · Rentcast Connected</span>
      </header>

      <div className="layout">
        <nav className="sidebar">
          <div className="nav-section">Analysis</div>
          {['Property Lookup', 'Comps & ARV', 'Rehab Estimator', 'Deal Math'].map((label, i) => (
            <div key={i} className={`nav-item ${step === i ? 'active' : ''}`} onClick={() => goStep(i)}>
              <span>{label}</span>
              {done.includes(i) && <span className="nav-check">✓</span>}
            </div>
          ))}
          {propData && (
            <>
              <div className="nav-section" style={{ marginTop: 12 }}>Subject Property</div>
              <div style={{ padding: '6px 16px 2px', fontSize: 12, color: 'var(--text2)', lineHeight: 1.5 }}>
                <div style={{ fontWeight: 600, color: 'var(--text)' }}>{propData.addressLine1}</div>
                <div>{propData.city}, {propData.state}</div>
                {propData.bedrooms && <div>{propData.bedrooms} bd · {propData.bathrooms} ba · {propData.squareFootage?.toLocaleString()} sf</div>}
                {propData.yearBuilt && <div>Built {propData.yearBuilt}</div>}
              </div>
            </>
          )}
          {arv > 0 && (
            <>
              <div className="nav-section" style={{ marginTop: 12 }}>Quick Numbers</div>
              <div style={{ padding: '6px 16px', fontSize: 12, lineHeight: 2 }}>
                <div>ARV: <strong style={{ fontFamily: 'DM Mono', color: 'var(--accent)' }}>{fmt(arv)}</strong></div>
                {rehabMid > 0 && <div>Rehab: <strong style={{ fontFamily: 'DM Mono' }}>{fmt(rehabMid)}</strong></div>}
                {flipProfit !== 0 && <div>Profit: <strong style={{ fontFamily: 'DM Mono', color: flipProfit >= 0 ? 'var(--green)' : 'var(--red)' }}>{fmt(flipProfit)}</strong></div>}
                <div>MAO: <strong style={{ fontFamily: 'DM Mono' }}>{fmt(mao)}</strong></div>
              </div>
            </>
          )}
        </nav>

        <main className="main">
          {/* STEP BAR */}
          <div className="step-bar">
            {STEPS.map((s, i) => (
              <div key={i} className={`step ${step === i ? 'active' : ''} ${done.includes(i) ? 'done' : ''}`} onClick={() => goStep(i)}>
                <div className="step-num">{done.includes(i) ? '✓' : i + 1}</div>
                {s}
              </div>
            ))}
          </div>

          {/* ===== STEP 0: PROPERTY ===== */}
          {step === 0 && (
            <>
              <div className="page-header">
                <h2>Property Lookup</h2>
                <p>Enter the address to pull property data, AVM, and sold comps from Rentcast</p>
              </div>

              <div className="card">
                <div className="card-title">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                  Property address
                </div>
                <div className="form-row">
                  <label className="form-label">Street address</label>
                  <input className="form-input" placeholder="e.g. 1108 Meridene Dr" value={street} onChange={e => setStreet(e.target.value)} onKeyDown={e => e.key === 'Enter' && lookup()} />
                </div>
                <div className="two-col">
                  <div className="form-row">
                    <label className="form-label">City</label>
                    <input className="form-input" value={city} onChange={e => setCity(e.target.value)} />
                  </div>
                  <div className="form-row">
                    <label className="form-label">State</label>
                    <input className="form-input" value={stateAbbr} onChange={e => setStateAbbr(e.target.value)} style={{ maxWidth: 80 }} />
                  </div>
                </div>
                {propError && <div style={{ color: 'var(--red)', fontSize: 12, marginBottom: 12 }}>⚠ {propError}</div>}
                <button className="btn btn-primary btn-full" onClick={lookup} disabled={propLoading}>
                  {propLoading ? '↻ Pulling data...' : '⬇ Pull Property Data'}
                </button>
              </div>

              <div className="card">
                <div className="card-title">Deal Parameters</div>
                <div className="two-col">
                  <div className="form-row">
                    <label className="form-label">Purchase price</label>
                    <div className="input-wrap">
                      <span className="input-prefix">$</span>
                      <input className="form-input has-prefix" type="number" placeholder="160000" value={purchasePrice} onChange={e => { setPurchasePrice(e.target.value); setClosingCosts(estimateClosingCosts(parseFloat(e.target.value)||0, loanType)) }} />
                    </div>
                  </div>
                  <div className="form-row">
                    <label className="form-label">Desired profit</label>
                    <div className="input-wrap">
                      <span className="input-prefix">$</span>
                      <input className="form-input has-prefix" type="number" placeholder="30000" value={desiredProfit} onChange={e => setDesiredProfit(e.target.value)} />
                    </div>
                  </div>
                </div>
                <div className="two-col">
                  <div className="form-row">
                    <label className="form-label">Loan type</label>
                    <select className="form-input" value={loanType} onChange={e => { setLoanType(e.target.value); setClosingCosts(estimateClosingCosts(parseFloat(purchasePrice)||0, e.target.value)) }}>
                      <option value="cash">Cash</option>
                      <option value="conv">Conventional</option>
                      <option value="fha">FHA</option>
                    </select>
                  </div>
                  <div className="form-row">
                    <label className="form-label">Strategy</label>
                    <select className="form-input" value={strategy} onChange={e => setStrategy(e.target.value)}>
                      <option>Flip (resale)</option>
                      <option>BRRRR (hold/rent)</option>
                      <option>Undecided</option>
                    </select>
                  </div>
                </div>

                {closingCosts && (
                  <>
                    <div className="divider" />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text2)' }}>Estimated closing costs (auto)</div>
                      <div style={{ fontSize: 13, fontWeight: 600, fontFamily: 'DM Mono' }}>{fmt(closingCosts.total)} <span style={{ fontSize: 11, color: 'var(--text3)' }}>({closingCosts.pct}%)</span></div>
                    </div>
                    <div className="cc-breakdown">
                      {closingCosts.breakdown.filter(r => r.val > 0).map((r, i) => (
                        <div key={i} className="cc-row"><span>{r.label}</span><span style={{ fontFamily: 'DM Mono' }}>{fmt(r.val)}</span></div>
                      ))}
                      <div className="cc-row total-row"><span>Total</span><span style={{ fontFamily: 'DM Mono' }}>{fmt(closingCosts.total)}</span></div>
                    </div>
                    <div className="form-row" style={{ marginTop: 10, marginBottom: 0 }}>
                      <label className="form-label">Override closing costs (optional)</label>
                      <div className="input-wrap">
                        <span className="input-prefix">$</span>
                        <input className="form-input has-prefix" type="number" placeholder={`Leave blank to use estimate (${fmt(closingCosts.total)})`} value={closingOverride} onChange={e => setClosingOverride(e.target.value)} />
                      </div>
                      <div className="form-hint">Based on your HUD analysis: avg 2.94% for cash purchases in Baltimore City (excl. auction fees)</div>
                    </div>
                  </>
                )}
              </div>

              {propLoading && <div className="loading"><div className="spinner" />Pulling data from Rentcast...</div>}

              {propData && (
                <div className="prop-banner">
                  <div className="prop-address">{propData.addressLine1}, {propData.city}, {propData.state} {propData.zipCode}</div>
                  <div className="prop-grid">
                    <div><div className="prop-stat-label">Living area</div><div className="prop-stat-value">{propData.squareFootage ? propData.squareFootage.toLocaleString() + ' sf' : '—'}</div></div>
                    <div><div className="prop-stat-label">Beds / baths</div><div className="prop-stat-value">{propData.bedrooms || '—'} / {propData.bathrooms || '—'}</div></div>
                    <div><div className="prop-stat-label">Year built</div><div className="prop-stat-value">{propData.yearBuilt || '—'}</div></div>
                    <div><div className="prop-stat-label">Lot size</div><div className="prop-stat-value">{propData.lotSize ? propData.lotSize.toLocaleString() + ' sf' : '—'}</div></div>
                    <div><div className="prop-stat-label">Last sold</div><div className="prop-stat-value" style={{ fontSize: 12 }}>{propData.lastSaleDate ? new Date(propData.lastSaleDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—'}</div></div>
                    <div><div className="prop-stat-label">Last sale price</div><div className="prop-stat-value">{propData.lastSalePrice ? fmt(propData.lastSalePrice) : '—'}</div></div>
                    <div><div className="prop-stat-label">AVM estimate</div><div className="prop-stat-value">{valueData?.price ? fmt(valueData.price) : '—'}</div></div>
                    <div><div className="prop-stat-label">Tax assessed</div><div className="prop-stat-value">{propData.assessedValue ? fmt(propData.assessedValue) : '—'}</div></div>
                  </div>
                  <YearFlags year={propData.yearBuilt} />
                </div>
              )}

              {propData && (
                <button className="btn btn-primary btn-full" onClick={() => setStep(1)}>
                  View Comps & Set ARV →
                </button>
              )}
            </>
          )}

          {/* ===== STEP 1: COMPS & ARV ===== */}
          {step === 1 && (
            <>
              <div className="page-header">
                <h2>Comps & ARV</h2>
                <p>Sold comps · last 180 days · within 0.5 mi · Select which to include in ARV</p>
              </div>

              {allComps.length === 0 && (
                <div className="info-box"><h4>No comps returned</h4><p>Rentcast didn't return comps for this address. Set your ARV manually below.</p></div>
              )}

              {allComps.length > 0 && (
                <div className="card">
                  <div className="card-title" style={{ justifyContent: 'space-between' }}>
                    <span>Sold comparables ({allComps.length} found · {selectedComps.length} selected)</span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => setSelectedComps(allComps.map((_, i) => i))}>All</button>
                      <button className="btn btn-secondary btn-sm" onClick={() => setSelectedComps([])}>None</button>
                    </div>
                  </div>
                  <div className="comp-grid">
                    {allComps.map((c, i) => {
                      const isSel = selectedComps.includes(i)
                      const ppsf = c.price && c.squareFootage ? Math.round(c.price / c.squareFootage) : null
                      const saleDate = c.removedDate ? new Date(c.removedDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
                      const zUrl = `https://www.zillow.com/homes/${encodeURIComponent((c.addressLine1 || '') + ' ' + (c.city || city) + ' ' + (c.state || stateAbbr))}_rb/`
                      const rfUrl = `https://www.redfin.com/search#location=${encodeURIComponent((c.addressLine1 || '') + ' ' + (c.city || city) + ' ' + (c.state || stateAbbr))}`
                      return (
                        <div key={i} className={`comp-card ${isSel ? 'selected' : 'excluded'}`} onClick={() => toggleComp(i)}>
                          <div className="comp-photo">
                            <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>View photos:</div>
                            <div className="comp-links">
                              <a href={zUrl} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}>Zillow</a>
                              <a href={rfUrl} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}>Redfin</a>
                            </div>
                          </div>
                          <div className="comp-body">
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <div className="comp-addr">{c.addressLine1 || 'Unknown'}</div>
                              <input type="checkbox" className="comp-check" checked={isSel} onChange={() => toggleComp(i)} onClick={e => e.stopPropagation()} />
                            </div>
                            <div className="comp-meta">{c.bedrooms || '—'} bd · {c.bathrooms || '—'} ba · {c.squareFootage ? c.squareFootage.toLocaleString() + ' sf' : '—'}</div>
                            <div className="comp-meta">Sold {saleDate}</div>
                            <div className="comp-price">{c.price ? fmt(c.price) : '—'}</div>
                            {ppsf && <div className="comp-ppsf">{fmt(ppsf)}/sf</div>}
                            {c.distance && <div className="comp-dist">📍 {c.distance.toFixed(2)} mi</div>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="card">
                <div className="card-title">ARV Calculator</div>
                {arv > 0 && (
                  <div className="arv-box">
                    <div className="arv-num">{fmt(arv)}</div>
                    <div className="arv-sub">
                      {(() => { const ppsfs = selectedComps.map(i => allComps[i]?.price && allComps[i]?.squareFootage ? allComps[i].price / allComps[i].squareFootage : 0).filter(Boolean); const avg = ppsfs.length > 0 ? Math.round(ppsfs.reduce((a,b) => a+b, 0) / ppsfs.length) : 0; return `${selectedComps.length} comps selected \u00b7 avg ${fmt(avg)}/sf \u00b7 ${sqft.toLocaleString()} sf subject`; })()}
                    </div>
                  </div>
                )}
                <div className="two-col">
                  <div className="form-row">
                    <label className="form-label">Manual ARV override</label>
                    <div className="input-wrap">
                      <span className="input-prefix">$</span>
                      <input className="form-input has-prefix" type="number" placeholder="Leave blank to use comps" value={arvOverride} onChange={e => setArvOverride(e.target.value)} />
                    </div>
                  </div>
                  <div className="form-row">
                    <label className="form-label">ARV adjustment (%)</label>
                    <div className="input-wrap">
                      <input className="form-input" type="number" placeholder="e.g. -5 for conservative" value={arvAdj} onChange={e => setArvAdj(e.target.value)} />
                      <span className="input-suffix-icon">%</span>
                    </div>
                  </div>
                </div>
                {selectedComps.length > 0 && (
                  <div className="stat-grid">
                    <div className="stat-card"><div className="stat-label">Avg $/sf (comps)</div><div className="stat-value">{fmt(Math.round(selectedComps.map(i => allComps[i]?.price && allComps[i]?.squareFootage ? allComps[i].price / allComps[i].squareFootage : 0).filter(Boolean).reduce((a, b) => a + b, 0) / Math.max(1, selectedComps.filter(i => allComps[i]?.price && allComps[i]?.squareFootage).length)))}</div></div>
                    <div className="stat-card"><div className="stat-label">Low comp</div><div className="stat-value" style={{ fontSize: 14 }}>{fmt(Math.min(...selectedComps.map(i => allComps[i]?.price).filter(Boolean)))}</div></div>
                    <div className="stat-card"><div className="stat-label">High comp</div><div className="stat-value" style={{ fontSize: 14 }}>{fmt(Math.max(...selectedComps.map(i => allComps[i]?.price).filter(Boolean)))}</div></div>
                    <div className="stat-card"><div className="stat-label">Median comp</div><div className="stat-value" style={{ fontSize: 14 }}>{fmt([...selectedComps.map(i => allComps[i]?.price).filter(Boolean)].sort((a,b)=>a-b)[Math.floor(selectedComps.filter(i=>allComps[i]?.price).length/2)])}</div></div>
                  </div>
                )}
                <button className="btn btn-primary btn-full" onClick={() => { markDone(1); setStep(2) }}>
                  Go to Rehab Estimator →
                </button>
              </div>
            </>
          )}

          {/* ===== STEP 2: REHAB ===== */}
          {step === 2 && (
            <>
              <div className="page-header">
                <h2>Rehab Estimator</h2>
                <p>Sqft-scaled to your actual project costs · Paste walkthrough notes or voice transcript</p>
              </div>

              <div className="card">
                <div className="card-title">Living area</div>
                <div className="range-row">
                  <label>Sqft</label>
                  <input type="range" min={500} max={4000} step={50} value={sqft} onChange={e => setSqft(parseInt(e.target.value))} />
                  <span className="range-val">{sqft.toLocaleString()} sf</span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text3)' }}>
                  <span className="scale-tag st-direct">direct</span> paint · flooring · drywall · insulation · trim &nbsp;
                  <span className="scale-tag st-partial">partial</span> electrical · plumbing · demo &nbsp;
                  <span className="scale-tag st-fixed">fixed</span> HVAC · cabinets · appliances
                </div>
              </div>

              <div className="card">
                <div className="card-title">Rooms in scope</div>
                <div className="pill-group">
                  {['Kitchen', 'Primary Bath', 'Hall Bath', 'Half Bath', 'Basement', 'Living Room', 'Bedrooms', 'Exterior', 'Roof', 'HVAC', 'Electrical Panel', 'Laundry', 'Deck / Porch'].map(r => (
                    <div key={r} className={`pill ${rooms.includes(r) ? 'on' : ''}`} onClick={() => togRoom(r)}>{r}</div>
                  ))}
                </div>
              </div>

              <div className="card">
                <div className="card-title">Walkthrough notes</div>
                <textarea className="form-input" rows={7} style={{ resize: 'vertical' }}
                  placeholder="Paste voice transcript or type notes. Example: Kitchen needs full gut — cabinets, counters, move plumbing. Two baths need gut. Basement water on east wall, no sump. Roof original curling shingles. HVAC 2003 furnace, AC missing. 100A panel needs upgrade to 200A..."
                  value={notes} onChange={e => setNotes(e.target.value)} />
                <div className="form-hint" style={{ marginTop: 8 }}>💡 Tip: On iPhone, record in Voice Memos → tap ••• → View Transcript → copy and paste here</div>
              </div>

              <div className="two-col">
                <div className="form-row">
                  <label className="form-label">Property type</label>
                  <select className="form-input" value={propType} onChange={e => setPropType(e.target.value)}>
                    <option>Rowhouse / Townhouse</option>
                    <option>Semi-detached</option>
                    <option>Detached SFH</option>
                    <option>2-unit / Duplex</option>
                    <option>Condo</option>
                  </select>
                </div>
                <div className="form-row">
                  <label className="form-label">Strategy</label>
                  <select className="form-input" value={strategy} onChange={e => setStrategy(e.target.value)}>
                    <option>Flip (resale)</option>
                    <option>BRRRR (hold/rent)</option>
                    <option>Undecided</option>
                  </select>
                </div>
              </div>

              <button className="btn btn-primary btn-full" onClick={runRehab} disabled={rehabLoading}>
                {rehabLoading ? '↻ Analyzing...' : '⚡ Generate Rehab Estimate'}
              </button>

              {rehabLoading && <div className="loading" style={{ paddingTop: '1rem' }}><div className="spinner" />Analyzing against your cost history...</div>}

              {rehabEst && (
                <div className="card" style={{ marginTop: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>Rehab estimate · {sqft.toLocaleString()} sf</div>
                      <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>Range: {fmt(rehabEst.total_low)} – {fmt(rehabEst.total_high)}</div>
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 700, fontFamily: 'DM Mono' }}>{fmt(rehabEst.total_mid)}</div>
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>
                      <span>Confidence</span>
                      <span style={{ fontWeight: 600, color: rehabEst.confidence_overall >= 70 ? 'var(--green)' : rehabEst.confidence_overall >= 50 ? 'var(--amber)' : 'var(--red)' }}>{rehabEst.confidence_overall}%</span>
                    </div>
                    <div style={{ height: 4, background: 'var(--bg3)', borderRadius: 2 }}>
                      <div style={{ height: '100%', borderRadius: 2, width: rehabEst.confidence_overall + '%', background: rehabEst.confidence_overall >= 70 ? 'var(--green)' : rehabEst.confidence_overall >= 50 ? 'var(--amber)' : 'var(--red)' }} />
                    </div>
                  </div>
                  {rehabEst.sqft_note && <div style={{ fontSize: 11, color: 'var(--text3)', background: 'var(--bg3)', borderRadius: 'var(--radius-sm)', padding: '6px 10px', marginBottom: 12 }}>📐 {rehabEst.sqft_note}</div>}
                  {rehabEst.clarifying_questions?.length > 0 && (
                    <div className="info-box" style={{ marginBottom: 12 }}>
                      <h4>Clarifying questions</h4>
                      <ul style={{ paddingLeft: 16 }}>{rehabEst.clarifying_questions.map((q, i) => <li key={i}>{q}</li>)}</ul>
                    </div>
                  )}
                  {rehabEst.flags?.length > 0 && (
                    <div className="warn-box" style={{ marginBottom: 12 }}>
                      <h4>Risk flags</h4>
                      <ul style={{ paddingLeft: 16 }}>{rehabEst.flags.map((f, i) => <li key={i}>{f}</li>)}</ul>
                    </div>
                  )}
                  <div className="line-items">
                    {rehabEst.scope_items.map((item, i) => (
                      <div key={i} className="line-item">
                        <span className="li-label">{item.label} <span className={`scale-tag ${scMap[item.scale_type] || 'st-fixed'}`}>{item.scale_type}</span><br/><span style={{ fontSize: 10, color: 'var(--text3)' }}>{item.source}</span></span>
                        <div style={{ textAlign: 'right' }}>
                          <div className="li-val">{fmt(item.estimated_cost)}</div>
                          <div style={{ fontSize: 10, color: 'var(--text3)' }}>{fmt(item.low)}–{fmt(item.high)}</div>
                        </div>
                      </div>
                    ))}
                    <div className="line-item">
                      <span className="li-label" style={{ color: 'var(--text3)' }}>Contingency (15%)</span>
                      <span className="li-val" style={{ color: 'var(--text3)' }}>{fmt(rehabEst.contingency)}</span>
                    </div>
                    <div className="line-item total">
                      <span>Total rehab estimate</span>
                      <span className="li-val">{fmt(rehabEst.total_mid)}</span>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ===== STEP 3: DEAL MATH ===== */}
          {step === 3 && (
            <>
              <div className="page-header">
                <h2>Deal Math</h2>
                <p>Full acquisition → rehab → carry → sell analysis</p>
              </div>

              {arv === 0 && <div className="info-box"><h4>Set your ARV first</h4><p>Go to Step 2 and select comps or enter a manual ARV to see deal math.</p></div>}

              {arv > 0 && (
                <>
                  <div className={`deal-hero ${profitClass}`}>
                    <div>
                      <div className="deal-hero-num">{fmt(flipProfit)}</div>
                      <div className="deal-hero-label">
                        {flipProfit >= parseFloat(desiredProfit || 0) ? '✓ Meets profit target' : flipProfit >= 0 ? '⚠ Below profit target' : '✗ Negative deal'}
                        {' · '}{fmtPct(roi)} ROI
                      </div>
                    </div>
                    <div className="deal-hero-metrics">
                      <div className="dhm"><div className="dhm-val">{fmt(mao)}</div><div className="dhm-label">MAO (70% rule)</div></div>
                      <div className="dhm"><div className="dhm-val">{fmt(allIn)}</div><div className="dhm-label">All-in cost</div></div>
                      <div className="dhm"><div className="dhm-val">{fmt(arv)}</div><div className="dhm-label">ARV</div></div>
                    </div>
                  </div>

                  <div className="two-col">
                    <div className="card" style={{ marginBottom: 0 }}>
                      <div className="card-title">Cost breakdown</div>
                      <div className="line-items">
                        <div className="line-item subtotal"><span>Acquisition</span><span className="li-val">{fmt(purchase + effectiveClosing)}</span></div>
                        <div className="line-item"><span className="li-label indent">Purchase price</span><span className="li-val">{fmt(purchase)}</span></div>
                        <div className="line-item"><span className="li-label indent">Closing costs</span><span className="li-val">{fmt(effectiveClosing)}</span></div>
                        <div className="line-item subtotal" style={{ marginTop: 8 }}><span>Rehab</span><span className="li-val">{fmt(rehabMid)}</span></div>
                        {rehabEst && <>
                          <div className="line-item"><span className="li-label indent">Scope estimate</span><span className="li-val">{fmt(rehabEst.total_mid - rehabEst.contingency)}</span></div>
                          <div className="line-item"><span className="li-label indent">Contingency (15%)</span><span className="li-val">{fmt(rehabEst.contingency)}</span></div>
                        </>}
                        <div className="line-item subtotal" style={{ marginTop: 8 }}><span>Carry</span><span className="li-val">{fmt(holdingTotal)}</span></div>
                        <div className="line-item"><span className="li-label indent">Holding ({holdingMonths} mo × {fmt(holdingPerMonth)}/mo)</span><span className="li-val">{fmt(holdingTotal)}</span></div>
                        <div className="line-item subtotal" style={{ marginTop: 8 }}><span>Selling</span><span className="li-val">{fmt(sellingCosts)}</span></div>
                        <div className="line-item"><span className="li-label indent">Agent commission ({agentCommission}%)</span><span className="li-val">{fmt(Math.round(arv * agentCommission / 100))}</span></div>
                        <div className="line-item"><span className="li-label indent">Seller closing assist ({sellerClosing}%)</span><span className="li-val">{fmt(Math.round(arv * sellerClosing / 100))}</span></div>
                        <div className="line-item total"><span>Total all-in</span><span className="li-val">{fmt(allIn)}</span></div>
                        <div className="line-item total" style={{ borderTop: 'none' }}>
                          <span>Net profit</span>
                          <span className={`li-val ${flipProfit >= 0 ? 'pos' : 'neg'}`}>{fmt(flipProfit)}</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="card" style={{ marginBottom: 12 }}>
                        <div className="card-title">Adjust assumptions</div>
                        <div className="form-row">
                          <label className="form-label">Holding months</label>
                          <div className="range-row" style={{ marginBottom: 0 }}>
                            <input type="range" min={1} max={18} step={1} value={holdingMonths} onChange={e => setHoldingMonths(parseInt(e.target.value))} style={{ flex: 1 }} />
                            <span className="range-val">{holdingMonths} mo</span>
                          </div>
                        </div>
                        <div className="form-row">
                          <label className="form-label">Monthly hold cost</label>
                          <div className="input-wrap">
                            <span className="input-prefix">$</span>
                            <input className="form-input has-prefix" type="number" value={holdingPerMonth} onChange={e => setHoldingPerMonth(parseFloat(e.target.value) || 0)} />
                          </div>
                          <div className="form-hint">Mortgage / interest + taxes + insurance + utilities</div>
                        </div>
                        <div className="two-col">
                          <div className="form-row" style={{ marginBottom: 0 }}>
                            <label className="form-label">Agent commission (%)</label>
                            <div className="input-wrap">
                              <input className="form-input" type="number" value={agentCommission} onChange={e => setAgentCommission(parseFloat(e.target.value) || 0)} />
                              <span className="input-suffix-icon">%</span>
                            </div>
                          </div>
                          <div className="form-row" style={{ marginBottom: 0 }}>
                            <label className="form-label">Seller closing (%)</label>
                            <div className="input-wrap">
                              <input className="form-input" type="number" value={sellerClosing} onChange={e => setSellerClosing(parseFloat(e.target.value) || 0)} />
                              <span className="input-suffix-icon">%</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="card" style={{ marginBottom: 12 }}>
                        <div className="card-title">Key metrics</div>
                        <div className="line-items">
                          <div className="line-item"><span className="li-label">MAO (70% rule)</span><span className="li-val">{fmt(mao)}</span></div>
                          <div className="line-item"><span className="li-label">Equity at purchase</span><span className={`li-val ${equity >= 0 ? 'pos' : 'neg'}`}>{fmt(equity)}</span></div>
                          <div className="line-item"><span className="li-label">ROI on invested</span><span className="li-val">{roi.toFixed(1)}%</span></div>
                          <div className="line-item"><span className="li-label">Profit margin</span><span className="li-val">{arv > 0 ? ((flipProfit / arv) * 100).toFixed(1) : 0}%</span></div>
                          <div className="line-item"><span className="li-label">Rehab % of ARV</span><span className="li-val">{arv > 0 ? ((rehabMid / arv) * 100).toFixed(1) : 0}%</span></div>
                          <div className="line-item"><span className="li-label">$/sf rehab</span><span className="li-val">{sqft > 0 ? fmt(Math.round(rehabMid / sqft)) : '—'}/sf</span></div>
                        </div>
                      </div>

                      {rentData?.rent && (
                        <div className="card" style={{ marginBottom: 0 }}>
                          <div className="card-title">BRRRR / Rental view</div>
                          <div className="line-items">
                            <div className="line-item"><span className="li-label">Rent estimate</span><span className="li-val">{fmt(rentData.rent)}/mo</span></div>
                            <div className="line-item"><span className="li-label">Gross rent yield</span><span className="li-val">{arv > 0 ? ((rentData.rent * 12 / arv) * 100).toFixed(1) : '—'}%</span></div>
                            <div className="line-item"><span className="li-label">Est. cash-on-cash</span><span className="li-val">{totalIn > 0 ? (((rentData.rent * 12 * 0.55 - totalIn * 0.065) / totalIn) * 100).toFixed(1) : '—'}%</span></div>
                            <div className="line-item"><span className="li-label">Annual GRM</span><span className="li-val">{rentData.rent > 0 ? (arv / (rentData.rent * 12)).toFixed(1) : '—'}x</span></div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Holding time chart */}
                  <div className="card">
                    <div className="card-title">Profit vs. holding time</div>
                    <div className="holding-chart" style={{ height: 200 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={holdingChartData} margin={{ top: 5, right: 20, bottom: 5, left: 10 }}>
                          <XAxis dataKey="months" tick={{ fontSize: 11, fill: 'var(--text3)' }} />
                          <YAxis tick={{ fontSize: 11, fill: 'var(--text3)' }} tickFormatter={v => fmtK(v)} />
                          <Tooltip formatter={(v) => [fmt(v), 'Profit']} contentStyle={{ fontSize: 12, borderRadius: 6, border: '1px solid var(--border)' }} />
                          <ReferenceLine y={parseFloat(desiredProfit) || 0} stroke="var(--green)" strokeDasharray="4 4" label={{ value: 'Target', position: 'insideTopRight', fontSize: 10, fill: 'var(--green)' }} />
                          <ReferenceLine y={0} stroke="var(--red)" strokeDasharray="4 4" />
                          <Line type="monotone" dataKey="profit" stroke="var(--accent)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center' }}>Break-even at {holdingChartData.find(d => d.profit >= 0)?.months || 'never'} · Target profit at {holdingChartData.find(d => d.profit >= parseFloat(desiredProfit || 0))?.months || 'outside range'}</div>
                  </div>
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  )
}
