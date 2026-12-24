import { SECRETS } from "../extras/secrets";
import type { Try } from "../tryouts";

export default {
  place: 145,
  label: "For those who stay",
  where: "Nobody tells. Stay a while, or come back",
  make(game) {
    const { landscape } = game.state;
    const secret = SECRETS.get(landscape)?.(game);
    // The player may give the jar another landscape, and then it is not the place for it any more.
    return secret && { ...secret, step: (frame) => secret.step!(game.state.landscape === landscape ? frame : { ...frame, watching: true }) };
  },
} satisfies Try;
