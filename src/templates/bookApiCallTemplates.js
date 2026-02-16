import Mustache from 'mustache';
import j from 'jscodeshift'

const temp = (tempStr) => data => {
    const rendered = Mustache.render(tempStr, data)
    // console.log("rendered in api tempates ---", rendered)
    return j.template.expression([rendered])
}

const tempM = (tempStr) => (data = {}) => Mustache.render(tempStr, data)

export const balanceFunction  = temp(`{
    url: "{{{url}}}",
    host: "",
    book: "{{book}}",
    type: "balance",
    requestType: "response",
  }`)

export const socketFunction  = temp(`{
    url: "{{{url}}}",
    host: "{{book}}",
    book: "{{book}}",
    type: "socket",
    requestType: "socket",
  }
`)

export const liveFunction  = temp(`{
    url: "{{{url}}}",
    host: "",
    book: "{{book}}",
    type: "live",
    requestType: "response",
  }
`)

export const authFunction = temp(`
{
    url: "{{{url}}}",
    host: "",
    book: "{{book}}",
    type: "tokenRefresh",
    requestType: "request",
    getData: (data) => {
      return data?.request?.request?.headers?.Authorization || "";
    },
  }
  `)

export const getHeadersComment = tempM(`
*
* @param {Object} book object in memory
*
`)

export const getHeaders = temp(`({{book}}) => {
    const endUrl = {{book}}.url.replace("https://", "");
    const headers = \`{{{headers}}}\`;

    const checkForErros = () => {
      return {
        error: false,
        errors: [],
      };
    }
    return [headers, endUrl, checkForErros];
  }
`)


export const settledBetQueryComment = tempM(`
 *
 * @param {Object} inMemoryDb
 * @returns
 *
 * @example
{{{jsDocExample}}}
*
 `)

export const settledBetQuery = temp(`(inMemoryDb) => async (start, end) => {
  const {{book}} = inMemoryDb.getBook("{{book}}");
  const [headers, endUrl, checkForErrors] = getHeaders({{book}});
  const errors = checkForErrors()
  if (errors.error) return errors

  let res = null;

  try {
    const fetchRes = await fetch(\`https://api.\${endUrl}{{{url}}}{{#queryParams}}{{{queryParams}}}{{/queryParams}}\`, {
        method: '{{method}}',
        headers,
        {{#body}}
          body: \`{{{body}}}\`
        {{/body}}
    });

    res = await fetchRes.json();
  } catch (e) {
    console.log("Error with request", e);
    return;
  } finally {
    return ;
  }
}
`)

export const settledTransactionsQueryComment = tempM(`
 *
 * @param {Object} inMemoryDb
 * @returns
 *
 * @example
{{{jsDocExample}}}
 `)

export const settledTransactionsQuery = temp(`(inMemoryDb) =>
  async (offset = 0, limit = 20) => {
    const {{book}} = inMemoryDb.getBook("{{book}}");
    const [headers, endUrl, checkForErrors] = getHeaders({{book}});
    const errors = checkForErrors()
    if (errors.error) return errors

    if (!{{book}}.authToken) {
      pastDataLogger.error(
        "AuthToken token for {{book}} is missing. Cancelling request."
      );
      return {
        error: true,
        errors: [
          "AuthToken token for {{book}} is missing. Cancelling request.",
        ],
        book: "{{book}}",
      };
    }

    let res = null;

    try {
      const fetchRes = await fetch(\`https://api.\${endUrl}{{{url}}}{{#queryParams}}{{{queryParams}}}{{/queryParams}}\`, {
        method: '{{method}}',
        headers,
        {{#body}}
          body: \`{{{body}}}\`
        {{/body}}
      });

      res = await fetchRes.json();
    } catch (e) {
      console.log("Error with request", e);
      return;
    } finally {
      return res;
    }
  }
`)

export const getBetslipsComment = tempM(`
 *
 * @param {Object} inMemoryDb
 * @returns {Object}
 *
 * @example
  {{{jsDocExample}}}
 *
 `)

export const getBetslips = temp(`(inMemoryDb) => async () => {
  const {{book}} = inMemoryDb.getBook("{{book}}");
  const [headers, endUrl, checkForErrors] = getHeaders({{book}});
  const errors = checkForErrors()
  if (errors.error) return errors

  let res = null;
  try {
    const fetchRes = await fetch(\`https://api.\${endUrl}{{{url}}}{{#queryParams}}{{{queryParams}}}{{/queryParams}}\`, {
        method: '{{method}}',
        headers,
        {{#body}}
          body: \`{{{body}}}\`
        {{/body}}
    });
    res = await fetchRes.json();
  } catch (e) {
    console.log("Error with request", e);
    return;
  } finally {
    return res;
  }
}
`)

export const getCashoutDataComment = tempM(`
 *
 * @param {Object} inMemoryDb
 * @returns {Object}
 *
 * @example
{{{jsDocExample}}}
 *
 `)

export const getCashoutData = temp(`(inMemoryDb) => async (betNumber) => {
  if (!betNumber) {
    {{book}}CashoutLogger.error("Bet number missing.");
    return {
      error: true,
      errors: ["Bet number missing."],
      book: "{{book}}",
    };
  }
  const {{book}} = inMemoryDb.getBook("{{book}}");
  const [headers, endUrl, checkForErrors] = getHeaders({{book}});
  const errors = checkForErrors()
  if (errors.error) return errors

  let res = null;
  try {
    const fetchRes = await fetch(\`https://api.\${endUrl}{{{url}}}{{#queryParams}}{{{queryParams}}}{{/queryParams}}\`, {
        method: '{{method}}',
        headers,
        {{#body}}
          body: \`{{{body}}}\`
        {{/body}}
    });

    res = await fetchRes.json();

  } catch (e) {
    {{book}}CashoutLogger.info("Error with request", e);
    return;
  } finally {
    return res;
  }
}
`)

export const getCashOutDataAndCashoutComment = tempM(`
 *
 * @param {Object} inMemoryDb
 * @returns {Object}
 *
 * @example
{{{jsDocExample}}}
*
 `)

export const getCashOutDataAndCashout = temp(`(inMemoryDb) => async (betNumber, originalStake, oddsObj) => {
   const {{book}} = inMemoryDb.getBook("{{book}}");
   const [headers, endUrl, checkForErrors] = getHeaders({{book}});
   const errors = checkForErrors()
   if (errors.error) return errors

   const cashoutData = await getCashoutData(inMemoryDb)(betNumber);
   if (cashoutData.error) return cashoutData;


   let res = null;
   try {
     const fetchRes = await fetch(\`https://api.\${endUrl}{{{url}}}{{#queryParams}}{{{queryParams}}}{{/queryParams}}\`, {
        method: '{{method}}',
        headers,
        {{#body}}
          body: \`{{{body}}}\`
        {{/body}}
     });

     res = await fetchRes.json();

     oddsObj.bet.cashedOut = true;
     oddsObj.bet.cashoutValue = cashoutData?.cashOutValue;

     return res;
   } catch (e) {
     {{book}}CashoutLogger.error("Error with request", e);
     return {
       error: true,
       errors: [e],
       book: "{{book}}",
     };
   } finally {
   }
 }
`)


export const makeBetComment = tempM(`
 *
 * @param {Object} inMemoryDb
 * @returns {Object}
 *
 * @example
{{{jsDocExample}}}
 *
 `)

export const makeBet = temp(`(inMemoryDb) =>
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
    {{book}}Logger.debug("make bet {{book}} start");

    const betStartTime = Date.now();
    timeObj.time8 = Date.now();

    if (!oddsId) {
      {{book}}Logger.error("Odds Id is missing", oddsId, " is missing.");
      return {
        error: true,
        errors: ["Odds Id is missing"],
        betStartTime,
        matchId,
        timeObj: timeObj,
        book: "{{book}}",
        arbId,
      };
    }

    const oddsObj =
      typeof oddsId === "object" ? oddsId : inMemoryDb.getOdd(oddsId);

    const betObj = bet || oddsObj.bet
    if (oddsObj.isSuspended) {
      {{book}}Logger.error("Odds are suspended", oddsId);
      return {
        error: true,
        errors: ["Odds are suspended"],
        betStartTime,
        matchId,
        timeObj: timeObj,
        book: "{{book}}",
        arbId,
      };
    }

    const {{book}} = inMemoryDb.getBook("{{book}}");
    const [headers, endUrl, checkForErrors] = getHeaders({{book}});
    const errors = checkForErrors()
    if (errors.error) return errors

    const makeBetRequiredDatRequestSend = makeBetRequiredDatRequest
      ? makeBetRequiredDatRequest
      : Object.assign({}, oddsObj?.bookSpecific.makeBetRequiredDatRequest);

    let res = null;

    try {
      {{book}}Logger.debug("Before fetch");
      timeObj.time9 = Date.now();
      // res = await execRequest(request)
      const fetchRes = await fetch(\`https://api.\${endUrl}{{{url}}}{{#queryParams}}{{{queryParams}}}{{/queryParams}}\`, {
        method: '{{method}}',
        body: JSON.stringify(makeBetRequireLdDatRequestSend),
        headers,
      });

      res = await fetchRes.json();

      {{book}}Logger.info("Raw res", res);

    } catch (e) {
      {{book}}Logger.error("Error with request", e);
    } finally {
      {{book}}Logger.info(
        "makeBetRequiredDatRequestSend",
        makeBetRequiredDatRequestSend
      );

      const event = inMemoryDb.getEventByLineId(oddsObj.lineId);

      const isError = fail;

      if (!isError) {
        betObj.oddsGotten = betObj.odds; // maybe confusing
        betObj.betSlipId = res?.betId;
      }

      const resData = {
        error: isError,
        errors: isError ? ["{{book}} makebet api call failed"] : [],
        // requestCurl: request,
        originalBet: Object.assign({}, betObj),
        res,
        betStartTime,
        event,
        matchId,
        timeObj: timeObj,
        book: "{{book}}",
        arbId,
      };
      {{book}}Logger.debug(resData);
      return resData;
    }
}
`)