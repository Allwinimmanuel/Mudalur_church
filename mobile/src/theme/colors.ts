export const COLORS = {
  navy: '#0B1F3A',
  navyLight: '#163561',
  royal: '#1D4ED8',
  gold: '#D4AF37',
  goldLight: '#F4E5B2',
  goldSoft: '#FEF9E7',
  white: '#FFFFFF',
  bg: '#F6F8FB',
  card: '#FFFFFF',
  border: '#E2E8F0',
  text: '#0F172A',
  textMuted: '#64748B',
  success: '#16A34A',
  danger: '#DC2626',
} as const;

export const RADIUS = {
  button: 14,
  input: 14,
  card: 20,
  panel: 26,
} as const;

export const SHADOWS = {
  card: {
    shadowColor: '#0B1F3A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
} as const;
