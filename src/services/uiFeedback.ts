import { soundEngine } from './audio';
import { haptics } from './haptics';

/** UI click sound + tap haptic, the feedback most menu buttons give. */
export function playClickFeedback() {
  soundEngine.playUiClick();
  haptics.trigger('tap');
}
