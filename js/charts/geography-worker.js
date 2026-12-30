import "../../vendor/d3.v7.min.js";
import { loadDataset } from "../datasets.js";
import { project } from "./geography.js";

// Keep parsing, IndexedDB cloning and projection off the animation thread.
const world = await loadDataset("world");
self.postMessage(project(world));
