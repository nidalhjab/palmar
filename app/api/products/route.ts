import { handle, ok, parseQuery } from "@/server/http";
import { getProducts } from "@/server/catalog";
import { catalogQuerySchema } from "@/schemas/product";

/** GET /api/products — published products with category/color/size/search filters and pagination. */
export const GET = handle(async (req) => ok(await getProducts(parseQuery(req, catalogQuerySchema))));
