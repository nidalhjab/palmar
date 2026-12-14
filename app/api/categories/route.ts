import { handle, ok } from "@/server/http";
import { getCategories } from "@/server/catalog";

export const GET = handle(async () => ok(await getCategories()));
