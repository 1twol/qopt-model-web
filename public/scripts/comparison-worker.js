import { compareTestSamplingMethods } from "./mc-test-engine.js?v=63db71e-3";

self.onmessage = event => {
  const { direct, rejection, pass, check, rejectionEfficiency } = compareTestSamplingMethods(event.data);
  self.postMessage({
    pass, check, rejectionEfficiency,
    direct: { config: direct.config, rawDBins: direct.rawDBins },
    rejection: { rawDBins: rejection.rawDBins }
  });
};
