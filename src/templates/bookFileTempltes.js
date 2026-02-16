
/*
Validatoin/data
- [ ] make `inMemoryDb` `state` for book. File `state.js`
- [ ] make `network intercept` to capture data. File `networkIntercept.js`
    - [ ] socket data
    - [ ] live data
- [ ] make `tracking` to track incoming network data. File `tracking.js`
- [ ] make `processData` functions to format and put data in the `inMemoryDb`. File `processData.js`
- [ ] make `error`s to validate data. File `errors.js`
- [ ] make a thread to process `live` data that conforms to [this](https://github.com/zakstal/intercept-websockets/blob/1-nj-live-triggers-arb-check-4-c/utils/processDataBooks/README.md). File `processDataLive.js`, `start<book>ChildProcess.js`, `processData.js`
- [ ] start live working (`start<book>ChildProcess.js`) in `startup.js`

API calls and related functions
- [ ] `makeBet` - used for the initial bet and swing arb. File `makeBet.js`.
- [ ] `makeBetPolling` - this may or may not be necessary but we need to know if the bet was successful. File `makeBet.js`.
- [ ] `cashout` - api call to cashout a bet. File `cashout.js`.
- [ ] `betSlip` - api call to check what betslips exist. File `cashout.js`.
- [ ] `getBetslipsMapByBetId` - not an api call, but takes the `betSlip` data and returns a map by betslip id. File `cashout.js`.
- [ ] `getBetslipId` - not an api call, but gets the betslip from a successful `makeBet` response. File `cashout.js`.
- [ ] `settledBets` - get all past and settled bets. File `pastData.js`

Chrome extension
- [ ] add `login` functionality. File `chromeExtension/contentScripts/<book>.js`
- [ ] add check if on live, send message
- [ ] add check if off live, send message
- [ ] add matching urls in `chromeExtension/manifest.js`


Every map exported from `crossBookMaps.js` and `crossBookProcessDataMap.js`should have an entry for any new book.

The new book file structure should look like this using `Giants` as an example book name.

```
- /processDataBooks
  - /giants
    - state.js √
    - networkIntercept.js √
    - processData.js √
    - tracking.js √
    - errors.js √
    - makeBet.js √
    - cashout.js √
    - pastData.js √
    - processData.js √
    - processDataLive.js √ // thread file
    - startGiantsChildProcess.js
*/

export const getHeadersFile = `
const getHeaders = () => {
    console.log('get headers')
}

module.exports = {
    getHeaders,
}
`

// See docs for config details
// TODO shoudl probably not need to be a template
export const networkInterceptConfig = `
{
    url: "",
    host: "{{book}}",
    book: "{{book}}",
    type: "socket",
    requestType: "socket",
  }
`
export const networkInterceptFileStub = `
module.exports = []`

export const startChildProcessFileStub = `
const start{{book}}ForLiveWithWorkerChildProcess = (inMemoryDb, fork) => {
    const {{book}}LiveWorker = fork(
      "utils/processDataBooks/{{book}}/processDataLive.js"
    );
    inMemoryDb.setChildProcess("{{book}}LiveWorker", {{book}}LiveWorker);
    {{book}}LiveWorker.on("message", (data) => {
      inMemoryDb.bulkSetLiveDataFromWoker(data, {}, "{{book}}");
    });
  };

  module.exports = start{{book}}ForLiveWithWorkerChildProcess;

`

export const processDataLiveFileStub = `
const { parseData } = require("../../writeArchiveData.js");
const { escapeApostrophe, hasApostrephe } = require("../utils");
const config = require("../../../getConfig")();
const { getHeaders } = require('./getHeadersFile')

/**
 * Should spit out an object like this
 * nb: the lines  object should be the same that comes out of socket data processing
 * See ./README.md for data shape output
 */
function {{book}}ForLive(data, eventsArr, linesArr, oddsArr) {
  const parsed = parseData(data);

  // TODO check for apostrophe. currently the systme can't handle apostrophes in the name.
  return {};
}

function mainParser(data) {
  const linesArr = [];
  const eventsArr = [];
  const oddsArr = [];
  const dataBySport = {{book}}ForLive(data, eventsArr, linesArr, oddsArr);
  return {
    lines: linesArr,
    events: eventsArr,
    odds: oddsArr,
    dataBySport,
  };
}

process.on("message", function (message) {
  // console.log(\`Message from main.js: \${message}\`);
  const data = mainParser(message);
  process.send(data);
});

`

// TODO add tests templates
export const pastDataFileStub = `
const { fetch } = require("../../fetch");
const sub = require("date-fns/sub");
const startOfDay = require("date-fns/startOfDay");
const isBefore = require("date-fns/isBefore");
const { wait } = require("../utils");

const { logger } = require("../../logger");
const { getHeaders } = require('./getHeadersFile')

const pastDataLogger = logger("{{book}}PastData");

const settledBetsQuery = (inMemoryDb) => async (start, end) => {
  console.log("settledBetsQuery")
};

const settledTransactionsQuery =
  (inMemoryDb) =>
  async (offset = 0, limit = 20) => {
    console.log('settledTransactionsQuery')
};

const types = {
  C: "credit",
  D: "debit",
};

const formatSettledBets = (transaction) => {
  if (!transaction) return;
  return {
    balance: null,
    initialBalance: null,
    finalBalance: 0,
    bookId: null,
    amount: 0,
    transactionType: "transaction",
    bookTransactionType: types[transaction.type],
    date: '',
    book: "{{book}}",
    description: 'description',
    arbId: null,
    originalTransaction: transaction,
  };
};

const formatBetResponses = (format) => (responses) => {
  return {
    book: "{{book}}",
    transactions: responses.map(format).filter(Boolean),
  };
};

const settledBets =
  (inMemoryDb) =>
  async ({
    maxDate = sub(new Date(), {
      months: 1,
    }),
    failSafeCountMax = 50,
    format = formatSettledBets,
  } = {}) => {
    let failSafeCount = 0;
    let limit = 0;
    let endRange = null;
    const responses = [];
    const maximumDate = maxDate && new Date(maxDate);

    while (failSafeCount < failSafeCountMax) {
      try {
        await wait(500);
        const res = await settledTransactionsQuery(inMemoryDb)(limit);
        limit += 20;

        if (!res) break;
        responses.push(res.items);

        if (maxDate) {
          const lastTransactionDateTime = new Date(
            res.items[res.items.length - 1].createdAtTs * 1000
          );

          const isBeforeOreSame =
            isBefore(lastTransactionDateTime, maximumDate) ||
            maximumDate === lastTransactionDateTime;

          if (isBeforeOreSame) break;
        }

        if (failSafeCount === failSafeCountMax) {
          pastDataLogger.info(
            "Fail safe value reached, ending pagination for getting transactions"
          );
        }

        failSafeCount++;
      } catch (e) {
        break;
      }
    }

    return formatBetResponses(format)(responses.flat());
  };

module.exports = {
  settledBets,
  formatSettledBets,
  settledBetsQuery,
};
`

// TODO add test file stub
export const cashoutFileStub = `
const { fetch } = require("../../fetch");
const { logger } = require("../../logger");
const { wait } = require("../utils");
const {{book}}CashoutLogger = logger("{{book}}Cashout");
const { getHeaders } = require('./getHeadersFile')


const getBetslips = (inMemoryDb) => async () => {
  console.log("getBetslips")
};

const getBetslipsMapByBetId = async (inMemoryDb) => {
    const betSlipRes = await getBetslips(inMemoryDb)();
};


const getCashoutData = (inMemoryDb) => async (betNumber) => {
    console.log('getCashoutData')
};

const getCashOutDataAndCashout =
  (inMemoryDb) => async (betNumber, originalStake, oddsObj) => {
   console.log("getCashOutDataAndCashout")
};

const getCashOutDataAndCashoutBasicArb = (inMemoryDb, currentArb) => {
    return getCashOutDataAndCashout(inMemoryDb)();
}

module.exports = {
    getBetslips,
    getBetslipsMapByBetId,
    getCashoutData,
    getCashOutDataAndCashout,
    getCashOutDataAndCashoutBasicArb,
  };
`

export const stateFileStub = `
module.exports = {
    url: null, // assigned from config
    onLiveTab: false,
    balance: null,
};`

// TODO need output for command line and index.js
// TODO add tests template
export const makeBetFileStub = `
const { logBet } = require("../../dataOutPipe");
const config = require("../../../getConfig")();
const { logger } = require("../../logger");
const {{book}}Logger = logger("{{book}} makebet");
const { getBetslips } = require("./cashout");
const { fetch } = require("../../fetch");
const { getHeaders } = require('./getHeadersFile')


const makeBet =
  (inMemoryDb) =>
  async ({
    oddsId,
    amountInCents = 50,
    wager,
    matchId,
    timeObj = {},
    arbId,
    makeBetRequiredDatRequest,
    bet,
  }) => {
    console.log("Make bet")
};

const getBetslipId = (res) => {
   console.log("getBetslip")
};

/**
 * NB: make sure the odds in the request object are correct!!!
 *
 * @param {string | object} oddsId
 * @param {int | null } stake
 * @param {int | null } wager - not different than stake just used by a different part of the system
 * @returns {Object}
 */
const makeBetCommandLine =
  (inMemoryDb) =>
  async ({
    oddsId,
    americanOddsId,
    stake = 0.5,
    wager,
    matchId,
    manualallyEnteredOdds,
    timeObj,
    arbId,
  }) => {
    return makeBet(inMemoryDb)({
      oddsId,
      americanOddsId,
      stake,
      wager,
      matchId,
      manualallyEnteredOdds,
      timeObj,
      arbId,
    });
  };

const getBalance = (balanceObj) => {
  return (
    balanceObj?.balance?.amount
  );
};
module.exports = {
  makeBet,
  makeBetCommandLine,
  getBetslipId,
  getBalance,
}
`

// TODO this will need to be updated when state is updated
// TODO config.{{book}}MinAccountBalance} will need to be updated in the config and config.example
// TODO this {{book}}?.balance?.accountBalance  will need to be updated when we have the right balance config
// TODO be sure the geo token check is working properly
export const errorsFileStub = `
const config = require("../../../getConfig")();
const { createSetTimeoutResettable } = require("../utils");

const setTimeoutResettable{{book}} = createSetTimeoutResettable();

const onValid = () => {}

const errors = [
  {
    isOn: true,
    name: \`{{book}} below minimum required balance \${config.{{book}}MinAccountBalance}\`,
    test: (inMemoryDb) =>
      inMemoryDb.books.{{book}}?.balance?.accountBalance >
      config.{{book}}MinAccountBalance,
    key: "balance",
    book: "{{book}}",
  },
  {
    isOn: true,
    name: "{{book}} is not on the live tab",
    key: "onLive",
    test: (inMemoryDb) => Boolean(inMemoryDb.books.{{book}}.onLiveTab),
    book: "{{book}}",
  },
  {
    isOn: true,
    name: "{{book}} geoToken expired",
    test: (inMemoryDb, validateMakeBetState) => {
      const { durationUntilNextCheck, timeOfNextCheck } =
        inMemoryDb.books?.{{book}}?.geoToken || {}
      const {{book}}GeoTokenState = inMemoryDb.books?.{{book}}?.geoToken?.state;

      if (!durationUntilNextCheck) return false;
      if (!timeOfNextCheck) return false;
      const isPast = timeOfNextCheck < Date.now();

      /**
       * When past we want to set the state to ready. This will allow us to listen
       * for an update to the {{book}} geoToken from the browser through the sockets.
       * We won't get the token or the new expiry time (which we will need) but
       * the we will be sure to get a new valid token so we can turn the proxy back on.
       */
      if (!isPast)
        setTimeoutResettable{{book}}(timeOfNextCheck?.getTime(), () => {
          validateMakeBetState(inMemoryDb)();
        });

      return !isPast;
    },
    key: "geoToken",
    book: "{{book}}",
  },
];

module.exports = {
  errors,
  onValid,
}

`

// TODO this will need to be updated when state is updated
export const trackingFileStub = `
module.exports = {
    socket: {
      count: 0,
      absoluteCount: 0,
      lastUpdate: null,
    },
    live: {
      count: 0,
      absoluteCount: 0,
      lastUpdate: null,
    },
    balance: {
      count: 0,
      absoluteCount: 0,
      lastUpdate: null,
    },
    geoUpdate: {
      count: 0,
      absoluteCount: 0,
      lastUpdate: null,
    },
    liveIsReady: {
      count: 0,
      absoluteCount: 0,
      lastUpdate: null,
    },
  };

`

/**
 * TODO needs chrome extension files for live etc
 */
export const processDataFileStub = `
const { parseData } = require("../../writeArchiveData.js");
const { inMemoryDb } = require("../../inMemoryDb/inMemoryDb.js");
const { logger } = require("../../logger");
const {{book}}Logger = logger("{{book}}ProcessData");
const { getActionsForBook } = require("../../networkIntercept");

const {{book}}ForSockets = (data, timeObj) => {
    console.log('{{book}}ForSockets')
}

const {{book}}SetAwayFromLIve = (data, timeObj) => {
    inMemoryDb.setOnLiveTab(false, "{{book}}");
};

const {{book}}SetOnLiveTab = (data, timeObj) => {
    inMemoryDb.setOnLiveTab(true, "{{book}}");
};

const {{book}}SetBalance = (data, timeObj) => {
    let parsed = parseData(data, { silenceErrors: true });
    if (!parsed) {
      return;
    }

    inMemoryDb.setBalance("{{book}}", parsed);
};

const {{book}}GeoUpdate = (data, timeObj) => {
    // may not be necessary
    console.log('{{book}}GeoUpdate')
}

/**
 *
 * socket: {
    count: 0,
    absoluteCount: 0,
    lastUpdate: null,
  },
 * @param {*} stats
 */
const {{book}}Stats = (stats) => {
  const actions = getActionsForBook("{{book}}");

  if (
    stats?.socket &&
    stats?.socket.count === 0 &&
    stats?.socket.lastUpdate === null
  ) {
    {{book}}Logger.info('No socket data, refreshing')
    actions?.reload?.action();
  }
};

/**
 * @param {Object} data
 */
const {{book}}ForLiveWithWorker = async (data, timeObj) => {
  {{book}}Logger.info("processing {{book}} live data --");

  inMemoryDb.getChildProcess().{{book}}LiveWorker.send(data);
  {{book}}Logger.info("complete! {{book}} live data");
};

module.exports = {
    processData: {
      live: {{book}}ForLiveWithWorker,
      socket: {{book}}ForSockets,
      awayFromLive: {{book}}SetAwayFromLIve,
      liveIsReady: {{book}}SetOnLiveTab,
      balance: {{book}}SetBalance,
      geoUpdate: {{book}}GeoUpdate,
      stats: {{book}}Stats,
    },
  };
`

export const apiFileStub = `
const {{book}}CashOut = require('./cashout')
const {{book}}Data = require('./pastData')
const {{book}}MakeBet = require("./makeBet");
const { logger } = require('../../logger')
const mainApiLogger = logger('{{book}}API')

const {{book}}API = (inMemoryDb, networkInterceptActions) => ({
'/bet/{{book}}': (req, res) => {
    var body = "";
    req.on("data", function (chunk) {
        body += chunk;
    });

    req.on("end", async function(){

        mainApiLogger.info("body", body)
        const resp = await {{book}}MakeBet.makeBetCommandLine(inMemoryDb)(JSON.parse(body))
        res.json(JSON.stringify(resp));
    });
  },
'/bet/{{book}}/get-settled-bets': (req, res) => {
    var body = "";
    req.on("data", function (chunk) {
        body += chunk;
    });

    req.on("end", async function(){
      mainApiLogger.info("body---", body)
      const data = await {{book}}Data.settledBets(inMemoryDb)({
        domActions: networkInterceptActions['{{book}}'],
      })

      res.json(JSON.stringify(data))
    });
  },
'/bet/{{book}}/get-cashout-data': (req, res) => {
    var body = "";
    req.on("data", function (chunk) {
        body += chunk;
    });

    req.on("end", function(){
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(body);
        mainApiLogger.info("body", body)
        {{book}}CashOut.getCashoutData(inMemoryDb)(JSON.parse(body))
    });
  },
'/bet/{{book}}/get-bet-slip': (req, res) => {
    var body = "";
    req.on("data", function (chunk) {
        body += chunk;
    });

    req.on("end", async function(){
      mainApiLogger.info("body", body)
      const data = await {{book}}CashOut.getBetslips(inMemoryDb)(JSON.parse(body))

      res.json(JSON.stringify(data))
    });
  },
'/bet/{{book}}/get-bet-slip/cashout-data': (req, res) => {
    var body = "";
    req.on("data", function (chunk) {
        body += chunk;
    });

    req.on("end", async function(){
      mainApiLogger.info("body", body)
      const data = await {{book}}CashOut.getCashOutDataFromBetslip(inMemoryDb)()

      res.json(JSON.stringify(data))
    });
  },
'/bet/{{book}}/cashout': (req, res) => {
    var body = "";
    req.on("data", function (chunk) {
        body += chunk;
    });

    req.on("end", async function(){
      mainApiLogger.info("body", body)
      const data = await {{book}}CashOut.getCashOutDataAndCashout(inMemoryDb)(JSON.parse(body))

      res.json(JSON.stringify(data))
    });
  },
})

module.exports = {{book}}API
`

export const commandLineStub = `
const { raFullServerUrl } = require('../../../constants')

const betSlip{{book}} = async (typeFilter) => {
  console.log('sent', typeFilter)
  const res = await fetch(\`\${raFullServerUrl}/bet/{{book}}/get-bet-slip\`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ typeFilter }),
  })

  const data = await res.json()

  console.log('data', JSON.stringify(JSON.parse(data), null, 2))

  return data
}

const settledBets{{book}} = async () => {
  const res = await fetch(\`\${raFullServerUrl}/bet/{{book}}/get-settled-bets\`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: null,
  })

  const data = await res.json()

  console.log('data', JSON.stringify(JSON.parse(data), null, 2))

  return data
}

const betSlipCashoutData{{book}} = async ({ log = true }) => {
  console.log('sent')
  const res = await fetch(\`\${raFullServerUrl}/bet/{{book}}/get-bet-slip/cashout-data\`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: {},
  })

  const data = await res.json()

  if (log) {
    console.log('data', JSON.stringify(JSON.parse(data), null, 2))
  }

  return data
}

const betslipChasout{{book}} = async (betSlipId) => {
  console.log('sent')
  const res = await fetch(\`\${raFullServerUrl}/bet/{{book}}/cashout\`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ betSlipId }),
  })

  const data = await res.json()

  if (log) {
    console.log('data', JSON.stringify(JSON.parse(data), null, 2))
  }

  return data
}

const betslipChasoutChoose{{book}} = async () => {
  const data = await betSlipCashoutData{{book}}({ log: true })
  // TODO finish make choosing for betslip id

  const answers = await inquirer.prompt([{
      type: 'input',
      name: 'selection',
      message: 'Enter in a betslip id'
  }])

  await betslipChasout{{book}}(answers.selection)
}

const makeBet = async (options) => {
  // Hacky solution. commander does not accept negative numbers as positional arguments
  // it will treat it as a flag.
  // OddsId is a negative number in {{book}} land
  let oddsId = null
  let americanOddsId = null
  let stake = null

  if (!options) {
    const [oddsIdCmd, americanOddsIdCmd, stakeCmd] = process.argv.slice(3, 5);
    oddsId = oddsIdCmd
    americanOddsId = americanOddsIdCmd
    stake = stakeCmd
  } else {
    oddsId = options.oddsId
    americanOddsId = options.americanOddsId
    stake = options.stake
  }

  if (!oddsId) {
    console.log(' oddsId: ', oddsId, ' is missing')
    return
  }

  console.log('sent')
  return await fetch(\`\${raFullServerUrl}/bet/{{book}}\`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({oddsId, americanOddsId, stake}),
  })
}


const commandlineFunctions = (program, createSubHeading) => {
  createSubHeading('{{book}}')
  program
      .command('betslip-{{book}} [typeFilter]')
      .description('Get betslip data for {{book}}. get settled bets by with a typeFilter of "settled" ')
      .action(betSlip{{book}});

  program
      .command('betslip-{{book}}-cashout-data')
      .alias('bbcd')
      .description('Get cashout data for current betslip')
      .action(betSlipCashoutData{{book}});

  program
      .command('betslip-{{book}}-cashout-choose')
      .alias('bbcc')
      .description('Cash out by choosing from cashout data')
      .action(betslipChasoutChoose{{book}});

  program
      .command('{{book}}-settled-bets')
      .alias('bsb')
      .description('Get settled bets for pointsbet')
      .action(settledBets{{book}});

  program
      .command('bet-{{book}} <oddsId> [americanOddsId] [stake]')
      .description('Place a bet manually on {{book}}. stake will default to 50 cents')
      .action(makeBet);
}

module.exports = {
  commandlineFunctions,
  betSlip{{book}},
  settledBets{{book}},
  betSlipCashoutData{{book}},
  betslipChasout{{book}},
  betslipChasoutChoose{{book}},
  makeBet,
}
`