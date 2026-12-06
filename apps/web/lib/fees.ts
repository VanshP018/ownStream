/** Platform fee in basis points → "3%" (or "2.5%"). The rate comes from the server config (PLATFORM_FEE_BPS). */
export const feePercent = (bps: number) => `${Number((bps / 100).toFixed(2))}%`;
