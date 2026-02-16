import {
    withoutParams,
    withParams,
    rootUrlTemplate,
    createHeader,
    finalApiCallOutput,
    apiDoc,
} from '../templates/cppApiCallTemplates.js';
import { iterate, exists, difference } from '../utils.js';
import { nonImportantRequestMethods } from './processFunctions.js';

import Mustache from 'mustache';
import _ from 'lodash';

export const getHeaders = (data) => {
    const { apiCalls } = data.currentData;

    const headerToRequest = {};
    const headerKeyToHeaderArr = {};
    const headerBuckets = {}
    const headerMap = {}

    const wordMap = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

    // Find  headers with the same keys and keep track of differences in values
    // this function is complete garbage.
    apiCalls.filter(apiCall => !!apiCall.name).forEach((apiCall, i) => {
        const keys = Object.keys(apiCall.reqHeaders).sort();
        const { name, reqHeaders } = apiCall;

        // array of keys gets set as a comma separated list
        if (!headerMap[keys]) {
            headerMap[keys] = {
                headersArr: _.mapValues(reqHeaders, val => [val]),
                headers: reqHeaders,
                members: [name],
                name: `sharedHeaders${_.capitalize(wordMap[i]) || i }`
            }
            return;
        }

        const { headersArr, members } = headerMap[keys];

        keys.filter(key => !headersArr[key].includes(reqHeaders[key]))
            .forEach(key => headersArr[key].push(reqHeaders[key]));

        members.push(name)
    })



    const headers = Object.values(headerMap)
    return headers;
}

// TODO this is an ugly function... make better
// exported for testing
export const getUrlStr = (urlBits) => {
    const [root, ...restUrlBits] = urlBits;
    return restUrlBits.reduce((arr, str) => {
        const isArray = Array.isArray(arr[arr.length - 1]);
        const isParam = str[0] === ':';

        if (isParam) {
            arr.push(str.slice(1));
            return arr;
        }

        if (isArray) {
            arr[arr.length - 1].push(str);
        } else {
            arr.push([str]);
        }

        return arr;
    }, []).map(strOrArr => {
        if (Array.isArray(strOrArr)) {
            return `"/${strOrArr.join('/')}/"`
        }

        return strOrArr;
    }).join(' + ').replace(/\/"$/g, '"')
}

// exported for testing
export const getRootUrls = (apiCalls) => {
    return apiCalls.reduce((obj, apiObj) => {
        if (obj[apiObj.url]) {
            return obj;
        }
        const rootUrlName = _.camelCase(apiObj.rootUrl.replace('https://', '').split('.'));
        obj[apiObj.rootUrl] = rootUrlName;
        return obj;

    }, {})
}

export const getQueryParamStr = (queryParamsObj) => {
    if (!queryParamsObj || !exists(queryParamsObj)) {
        return { argStr: '', queryStr: '' }
    }

    const typeTests = [
        [(val) => /^\d+$/.test(val), 'int'],
        [(val) => /^[+-]?\d+(\.\d+)?$/.test(val), 'float'],
        [(val) => /^true|false$/.test(val), 'bool'],
    ];

    const nameTypeArr = Object.entries(queryParamsObj).map(([key, val]) => {
        const [test, type] = typeTests.find(([test]) => test(val)) || [null, 'string'];

        return [type, key];
    })

    return {
        argStr: nameTypeArr.map(arr => arr.join(' ')).join(', '),
        queryValues: nameTypeArr.map(([type, key]) => ({ value: key, type: _.capitalize(type) }))
    }
}


const templateTest = [{
        test: (route) => {
            const isUrlParams = Boolean(route.params && route.params.length);
            const isBody = exists(route.body);
            return !isUrlParams && !isBody;
        },
        getData: (route, rootUrls, headerName) => {
            const baeUrlName = rootUrls[route.rootUrl]
            const url = `${baeUrlName} + ` + getUrlStr(route.urlBits);

            return {
                template: withoutParams,
                data: { name: route.name, url, method: route.method, headerName },
            }
        }
    },
    {
        test: (route) => {
            const isUrlParams = Boolean(route.params && route.params.length);
            const isBody = exists(route.body);
            return isUrlParams || isBody;
        },
        getData: (route, rootUrls, headerName) => {
            const paramsArgs = route.params ? route.params.map(([pos, arg]) => ['std::string', arg].join(' ')) : [];
            const { argStr, queryValues } = getQueryParamStr(route.queryParams)


            const baeUrlName = rootUrls[route.rootUrl]
            const url = `${baeUrlName} + ` + getUrlStr(route.urlBits);

            return {
                template: withParams,
                data: {
                    name: route.name,
                    url: url,
                    method: route.method,
                    argsStr: [...paramsArgs, argStr].join(', '),
                    queryValues: queryValues,
                    isQueryValues: exists(queryValues),
                    headerName,
                    bodyRaw: route.body,
                    isBody: Boolean(route.body),
                    body: _.isObject(route.body) && exists(route.body) ?
                        JSON.stringify(route.body, null, 2).replace(/"/g, '\\"').split('\n') : null
                },
            }
        }
    },
]

export const createBaseApiTemplates = (data) => {

    const { apiCalls } = data.currentData;

    const rootUrls = getRootUrls(apiCalls);

    const rootUrlConstantsStr = Mustache.render(rootUrlTemplate, {
        rootUrls: Object.entries(rootUrls).map(arr => ({ url: arr[0], name: arr[1] }))
    });

    // get headers and create header template strings
    const headersArr = getHeaders(data);
    const headerTemplatesStr = headersArr
        .map(obj => {
            return Mustache.render(createHeader, {
                name: obj.name,
                headers: Object.entries(obj.headers).map(([key, value]) => ({ key, value: value.replace(/"/g, '\\"') })),
                headerMembers: obj.members.join(', '),
            });
        })


    // Get individual api call template strings
    const allRenderedCalls = apiCalls
        .filter(apiCall => !!apiCall.name)
        .filter(nonImportantRequestMethods)
        .map(route => {
            const configObj = templateTest.find(templateTest => templateTest.test(route));
            if (!configObj) return;

            const headerObj = headersArr.find(headerObj => headerObj.members.includes(route.name))
            const { template, data } = configObj.getData(route, rootUrls, headerObj && headerObj.name);
            return Mustache.render(template, data);
        }).filter(Boolean);

    const finalOutput = Mustache.render(finalApiCallOutput, {
        urlStr: rootUrlConstantsStr,
        headers: headerTemplatesStr,
        apiCalls: allRenderedCalls.join('\n')
    });


    return finalOutput;
}

export const createApiDocs = (data) => {
    console.log('createApiDocs---------')
    const { apiCalls, bookName } = data.currentData;

    const docs = apiCalls
        .filter(apiCall => !!apiCall.name)
        .filter(nonImportantRequestMethods)
        .map(apiCall => {
            const original = apiCall.originObject[0];
            const hasRequest = _.isObject(apiCall.body) ?
                exists(apiCall.body) :
                Boolean(apiCall.body)
            const hasResponse = _.isObject(original.response) ?
                exists(original.response) :
                Boolean(original.response)

            const hasQueryParams = exists(apiCall.queryParams);

            const pairDownArraysForEaseOfBrowsing = (response) => iterate(response, { array: (arr) => arr.slice(0, 2) })

            const reqHeaders = Object.entries(apiCall.reqHeaders).map(arr => arr.join(': ')).join('\n')

            return Mustache.render(apiDoc, {
                bookName,
                reqHeaders,
                url: original.url,
                queryParams: hasQueryParams ? JSON.stringify(apiCall.queryParams, null, 2) : '',
                queryParamInputOptions: hasQueryParams ? JSON.stringify(apiCall.queryParamInputOptions, null, 2) : '',
                name: apiCall.name,
                method: apiCall.method,
                request: hasRequest ? JSON.stringify(apiCall.body, null, 2) : '',
                response: hasResponse ? JSON.stringify(pairDownArraysForEaseOfBrowsing(original.response), null, 2) : ''
            });
        })
    docs.unshift(`# ${bookName} API docs (auto generated)`)
    return docs.join('\n')
}