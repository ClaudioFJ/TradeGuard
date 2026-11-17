import { config } from "./config.js";
import { app } from "./app.js";

app.listen(config.port, () => {
  console.log(`✔ API TradeGuard em http://localhost:${config.port}/api`);
});
