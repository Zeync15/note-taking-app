import { useNavigate } from 'react-router';

/**
 * Moves to another screen by replacing the one on show, never stacking it (decided 24 November 2026).
 * The history never grows past one entry, so iOS has nothing to go back to: its left-edge back swipe
 * does nothing, and cannot leave the blur it draws at the top after a swipe that is started and cancelled.
 * Every screen has its own way out instead, an X at the top right. Use this rather than useNavigate.
 */
export function useGo() {
  const navigate = useNavigate();
  return (to: string, state?: unknown) => navigate(to, { replace: true, state });
}
