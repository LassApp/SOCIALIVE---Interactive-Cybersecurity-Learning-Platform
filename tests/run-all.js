const login = require("./login.spec.js");
const home = require("./home.spec.js");
const scenario = require("./scenario.spec.js");
const phishing = require("./phishing.spec.js");
const sidebar = require("./sidebar.spec.js");
const token = require("./token.spec.js");
const llm = require("./llm.spec.js");
const packet = require("./packet.spec.js");
const disk = require("./disk.spec.js");
const ioDevices = require("./io.spec.js");
const ict = require("./ict.spec.js");
const stepFlow = require("./stepFlow.spec.js");
const http = require("./http.spec.js");
const cookie = require("./cookie.spec.js");
const network = require("./network.spec.js");
const display = require("./display.spec.js");
const binary = require("./binary.spec.js");
const netScales = require("./netScales.spec.js");

async function main() {
  const summaries = [];
  summaries.push(await login.run());
  summaries.push(await home.run());
  summaries.push(await scenario.run());
  summaries.push(await ict.run());
  summaries.push(await phishing.run());
  summaries.push(await sidebar.run());
  summaries.push(await token.run());
  summaries.push(await llm.run());
  summaries.push(await packet.run());
  summaries.push(await disk.run());
  summaries.push(await ioDevices.run());
  summaries.push(await stepFlow.run());
  summaries.push(await http.run());
  summaries.push(await cookie.run());
  summaries.push(await network.run());
  summaries.push(await display.run());
  summaries.push(await binary.run());
  summaries.push(await netScales.run());

  const totalChecks = summaries.reduce((sum, s) => sum + s.total, 0);
  const totalFailed = summaries.reduce((sum, s) => sum + s.failed, 0);

  console.log("========================================");
  summaries.forEach((s) => {
    console.log(`${s.suiteName}: ${s.total - s.failed}/${s.total}`);
  });
  console.log(`TOTALE: ${totalChecks - totalFailed}/${totalChecks} controlli superati`);
  console.log("========================================");

  process.exit(totalFailed > 0 ? 1 : 0);
}

main();
