import { nextNumber } from "./storageService";
export const generateDevisNumber = (a, s) =>
  nextNumber(a, s.prefixDevis || "DEV");
export const generateContractNumber = (a, p = "CTR") =>
  nextNumber(a, p || "CTR");
