export const SQFT_REF = 1500;

export const COST_DB = {
  kitchen_gut_full:    { label: 'Kitchen gut (full)',           scale: 'fixed',   low: 22000, mid: 28000, high: 38000, src: 'Your actuals (3 projects)' },
  kitchen_gut_light:   { label: 'Kitchen refresh (keep layout)',scale: 'fixed',   low: 8000,  mid: 12000, high: 18000, src: 'Derived from actuals' },
  cabinets_tops:       { label: 'Cabinets + countertops',       scale: 'fixed',   low: 7500,  mid: 10000, high: 15000, src: 'Current Cabinetry avg' },
  appliances_kitchen:  { label: 'Kitchen appliances',           scale: 'fixed',   low: 4200,  mid: 5500,  high: 8500,  src: 'Best Buy / HD actuals' },
  washer_dryer:        { label: 'Washer + dryer',               scale: 'fixed',   low: 800,   mid: 1400,  high: 2200,  src: 'Best Buy actual' },
  bath_gut_full:       { label: 'Bathroom gut (full)',          scale: 'fixed',   low: 8000,  mid: 12000, high: 18000, src: 'Your actuals' },
  bath_refresh:        { label: 'Bathroom refresh',             scale: 'fixed',   low: 3500,  mid: 5500,  high: 8000,  src: 'Derived from actuals' },
  ceramic_tile:        { label: 'Ceramic tile (mat + labor)',   scale: 'fixed',   low: 2500,  mid: 4500,  high: 7000,  src: 'Floor & Decor + labor' },
  hvac_full:           { label: 'HVAC replacement (furn + AC)', scale: 'fixed',   low: 10000, mid: 11500, high: 14000, src: 'CR HVAC actual: $11,300' },
  hvac_repair:         { label: 'HVAC repair / service',        scale: 'fixed',   low: 500,   mid: 1500,  high: 4000,  src: 'Market estimate' },
  elec_panel:          { label: 'Panel upgrade (200A)',         scale: 'fixed',   low: 2500,  mid: 3500,  high: 5000,  src: 'Baltimore market' },
  basement_waterproof: { label: 'Basement waterproofing',       scale: 'fixed',   low: 3500,  mid: 5000,  high: 9000,  src: 'Ms Waterproofing actuals' },
  basement_finish:     { label: 'Basement finishing',           scale: 'fixed',   low: 15000, mid: 22000, high: 35000, src: 'Market + your actuals' },
  roof_full:           { label: 'Roof replacement',             scale: 'fixed',   low: 8000,  mid: 14000, high: 22000, src: 'Baltimore market' },
  exterior_doors:      { label: 'Exterior doors',               scale: 'fixed',   low: 2000,  mid: 3500,  high: 6000,  src: '722 LaRue scope' },
  interior_doors:      { label: 'Interior doors (set)',         scale: 'partial', low: 1500,  mid: 2500,  high: 4000,  src: 'Your actuals' },
  windows:             { label: 'Windows',                      scale: 'partial', low: 2000,  mid: 4000,  high: 8000,  src: 'Market estimate' },
  staging:             { label: 'Staging (flip)',               scale: 'fixed',   low: 1500,  mid: 2500,  high: 4000,  src: 'Studio 1 Staging: $2,170' },
  permits:             { label: 'Permits + design fee',         scale: 'fixed',   low: 1500,  mid: 3000,  high: 6000,  src: 'Your actuals' },
  landscaping:         { label: 'Landscaping / cleanup',        scale: 'fixed',   low: 400,   mid: 1200,  high: 3000,  src: 'Alex Castillo actuals' },
  painting_interior:   { label: 'Interior painting',            scale: 'direct',  ppsf_low: 3.50, ppsf_mid: 4.75, ppsf_high: 6.00, src: 'Your actuals: ~$5/sf' },
  lvp_flooring:        { label: 'LVP flooring (mat + install)', scale: 'direct',  ppsf_low: 5.00, ppsf_mid: 7.00, ppsf_high: 9.00, src: 'RSP Flooring actuals' },
  drywall_full:        { label: 'Drywall hang + finish',        scale: 'direct',  ppsf_low: 2.50, ppsf_mid: 3.50, ppsf_high: 4.50, src: 'Your actuals avg' },
  drywall_partial:     { label: 'Drywall repairs (partial)',    scale: 'direct',  ppsf_low: 1.00, ppsf_mid: 1.75, ppsf_high: 2.50, src: 'Your actuals' },
  insulation:          { label: 'Insulation',                   scale: 'direct',  ppsf_low: 1.50, ppsf_mid: 2.25, ppsf_high: 3.00, src: 'Your actuals: ~$2.25/sf' },
  wood_trim:           { label: 'Wood trim (replace/install)',  scale: 'direct',  ppsf_low: 1.50, ppsf_mid: 2.50, ppsf_high: 3.50, src: 'Your actuals avg' },
  wood_floors:         { label: 'Hardwood refinish',            scale: 'direct',  ppsf_low: 4.00, ppsf_mid: 6.00, ppsf_high: 9.00, src: '722 LaRue scope' },
  elec_rough:          { label: 'Electrical rough + finish',    scale: 'partial', low: 2000,  mid: 3500,  high: 6000, ppsf_low: 0.50, ppsf_mid: 1.00, ppsf_high: 1.50, src: 'Sixto / Danny actuals' },
  plumbing_rough:      { label: 'Plumbing rough + trim',        scale: 'partial', low: 2500,  mid: 4500,  high: 8000, ppsf_low: 0.50, ppsf_mid: 0.80, ppsf_high: 1.20, src: 'One Sunshine / Rick actuals' },
  demo_haul:           { label: 'Demo + trash haul',            scale: 'partial', low: 800,   mid: 1500,  high: 3500, ppsf_low: 0.30, ppsf_mid: 0.60, ppsf_high: 1.00, src: 'Ever / Alex Castillo actuals' },
};

export function scaledCost(item, sqft) {
  if (item.scale === 'fixed') return { low: item.low, mid: item.mid, high: item.high };
  if (item.scale === 'direct') return { low: Math.round(sqft * item.ppsf_low), mid: Math.round(sqft * item.ppsf_mid), high: Math.round(sqft * item.ppsf_high) };
  const ratio = sqft / SQFT_REF;
  const factor = 1 + (ratio - 1) * 0.67;
  return { low: Math.round((item.low || sqft * item.ppsf_low) * factor), mid: Math.round((item.mid || sqft * item.ppsf_mid) * factor), high: Math.round((item.high || sqft * item.ppsf_high) * factor) };
}

// Baltimore City closing cost breakdown (from your HUD analysis)
// Avg standard cash: 2.94% | Transfer taxes alone ~1.5% of price
export function estimateClosingCosts(purchasePrice, loanType = 'cash') {
  const price = purchasePrice || 0;
  const transferTax = Math.round(price * 0.015);       // Baltimore City + State combined ~1.5%
  const titleInsurance = Math.round(Math.min(1300, Math.max(800, price * 0.007)));
  const titleCharges = Math.round(Math.min(900, Math.max(600, price * 0.004))); // exam, search, settlement fee
  const recordingFees = 120;
  const lienCert = 56;
  const waterEscrow = 150;

  let loanCosts = 0;
  let mip = 0;
  let prepaidInterest = 0;
  let impounds = 0;

  if (loanType === 'fha') {
    const loanAmt = price * 0.965;
    mip = Math.round(loanAmt * 0.0175);
    loanCosts = Math.round(price * 0.01) + 475 + 145 + 243 + 150; // origination + fees
    prepaidInterest = Math.round((loanAmt * 0.07 / 365) * 19);
    impounds = Math.round((price * 0.012 / 12) * 3 + (price * 0.014 / 12) * 6);
  } else if (loanType === 'conv') {
    const loanAmt = price * 0.80;
    loanCosts = Math.round(price * 0.01) + 400 + 150 + 200;
    prepaidInterest = Math.round((loanAmt * 0.07 / 365) * 19);
    impounds = Math.round((price * 0.012 / 12) * 3 + (price * 0.014 / 12) * 6);
  }

  const subtotal = transferTax + titleInsurance + titleCharges + recordingFees + lienCert + waterEscrow + loanCosts + mip + prepaidInterest + impounds;

  return {
    transferTax, titleInsurance, titleCharges, recordingFees,
    lienCert, waterEscrow, loanCosts, mip, prepaidInterest, impounds,
    total: subtotal,
    pct: price > 0 ? ((subtotal / price) * 100).toFixed(1) : '0',
    breakdown: [
      { label: 'Transfer taxes (Baltimore City + State)', val: transferTax },
      { label: 'Title insurance (owner + lender)', val: titleInsurance },
      { label: 'Title charges (exam, search, settlement)', val: titleCharges },
      { label: 'Recording fees', val: recordingFees },
      { label: 'Lien certificate', val: lienCert },
      { label: 'Water escrow', val: waterEscrow },
      ...(loanCosts > 0 ? [{ label: 'Loan origination + fees', val: loanCosts }] : []),
      ...(mip > 0 ? [{ label: 'FHA mortgage insurance premium (MIP)', val: mip }] : []),
      ...(prepaidInterest > 0 ? [{ label: 'Prepaid interest', val: prepaidInterest }] : []),
      ...(impounds > 0 ? [{ label: 'Impounds (tax + insurance escrow)', val: impounds }] : []),
    ]
  };
}
