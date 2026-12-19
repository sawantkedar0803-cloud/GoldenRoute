import { sampleEmergency } from "../../data/goldenroute/fixtures";
import { minute } from "../../lib/goldenroute/constants";
import { categories } from "../../lib/goldenroute/model";
import { createGoldenRouteStore } from "./goldenroute-store";
import { encode } from "./session";

// Replay fictional prior decisions in isolation, then publish one validated snapshot.
export function loadNetworkDemo(target: ReturnType<typeof createGoldenRouteStore>) {
  const store = createGoldenRouteStore();
  const a = store.getState();
  const ids: string[] = [];
  for (const [i, id] of ["H007", "H002", "H004", "H005", "H005", "H017", "H003", "H011"].entries()) {
    const { settings, hospitals } = store.getState().snapshot;
    const h = hospitals.find((x) => x.id === id);
    if (!h) throw Error("Missing demo site");
    const base = sampleEmergency(i === 0 ? undefined : h);
    const e = {
      ...base,
      category: categories[i],
      id: `E00${i + 1}`,
      ambulanceId: `A0${i + 1}`,
      createdAt: settings.now,
      pickup: {
        ...base.pickup,
        latitude: base.pickup.latitude + [0.012, 0.012, 0.012, 0.012, -0.014, 0.012, 0.001, 0.012][i],
      },
    };
    a.createEmergency(e);
    if (i === 6) continue;
    a.verifyAvailability(id);
    a.selectDestination(e.id, id);
    const r = a.sendPreAlert(e.id, id);
    if (!r) throw Error("Invalid network demo request");
    ids.push(r);
    if (!i) a.expireReservations(settings.now + 3 * minute);
    if (i === 2) a.rejectEmergency(e.id, id, "Preparation delay");
    if (i === 1 || i === 7 || i === 4) {
      const accepted = i === 4 ? ids[3] : r;
      const response = a.acceptEmergency(accepted);
      if (!response.ok) throw Error(response.reason);
      if (i === 7) {
        a.markArrived(r);
        a.releaseReservation(r, "completed");
      }
    }
  }
  a.updateSettings({ closed: ["Hindmata"] });
  target.getState().restore(encode(store.getState()));
}
