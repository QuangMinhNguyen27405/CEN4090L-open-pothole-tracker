import { app } from "./app.ts";
import { assertJwtSecret } from "./middleware/auth.middleware.ts";

assertJwtSecret(process.env.JWT_SECRET, process.env.NODE_ENV);

const port = Number(process.env.PORT ?? 8000);

app.listen(port, () => console.log(`API on http://localhost:${port}`));
