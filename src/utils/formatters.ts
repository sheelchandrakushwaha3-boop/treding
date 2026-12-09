export function formatINR(value: number, showDecimals = true): string {
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(abs);
  return `${value < 0 ? '-' : ''}₹${formatted}`;
}

export function formatSignedINR(value: number): string {
  const prefix = value > 0 ? '+' : value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${prefix}₹${formatted}`;
}

export function formatNumberIN(value: number, decimals = 2): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatVolumeIN(volume: number): string {
  if (volume >= 10_000_000) {
    return `${(volume / 10_000_000).toFixed(2)} Cr`;
  }
  if (volume >= 100_000) {
    return `${(volume / 100_000).toFixed(2)} L`;
  }
  if (volume >= 1_000) {
    return `${(volume / 1_000).toFixed(1)} K`;
  }
  return String(Math.round(volume));
}

export function formatMarketCap(cr: number): string {
  if (cr >= 100_000) {
    return `₹${(cr / 100_000).toFixed(2)}L Cr`;
  }
  return `₹${new Intl.NumberFormat('en-IN').format(Math.round(cr))} Cr`;
}

export function formatTimeIST(ms: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(ms));
}

export function formatDateTimeIST(ms: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ms));
}

export function roundTick(price: number): number {
  return Math.round(price * 20) / 20;
}
