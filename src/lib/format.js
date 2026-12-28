export const money = (value) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

export const shortDate = (iso) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
