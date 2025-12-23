// Compatibilidad: si el proyecto importa desde "@/lib/prisma",
// reexportamos el singleton definido en "./db".
export { prisma as default, prisma } from "./db";
