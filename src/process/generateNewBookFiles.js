import ora from 'ora';
import path from 'path';
import fs, { readFile } from 'fs';
import Mustache from 'mustache';
import inquirer from 'inquirer';
import inquirerCheckBox from 'inquirer-search-checkbox'
import searchList from 'inquirer-search-list'
inquirer.registerPrompt('search-checkbox', inquirerCheckBox);
inquirer.registerPrompt('search-list', searchList);

import chalk from 'chalk';
import _ from 'lodash';
import j from 'jscodeshift'
import { createTree } from './duplicateUrlFinder.js';
import log from '../log.js'

import { getFile, writeFile, getFilesInDirectory, iterate, exists, difference } from '../utils.js';
import { slowToClearAnswer, writeBookApiCalls, TEMPLATE_OUTPUT_FOLDER } from './processFunctions.js'
import {
    networkInterceptConfig,
    networkInterceptFileStub,
    startChildProcessFileStub,
    processDataLiveFileStub,
    pastDataFileStub,
    cashoutFileStub,
    stateFileStub,
    makeBetFileStub,
    errorsFileStub,
    trackingFileStub,
    processDataFileStub,
    getHeadersFile,
    apiFileStub,
    commandLineStub,
} from '../templates/bookFileTempltes.js'

import {
    settledBetQuery,
    settledTransactionsQuery,
    getBetslips,
    getCashoutData,
    getCashOutDataAndCashout,
    makeBet,
    socketFunction,
    balanceFunction,
    authFunction,
    liveFunction,
    getHeaders,

    settledBetQueryComment,
    settledTransactionsQueryComment,
    getBetslipsComment,
    getCashoutDataComment,
    getCashOutDataAndCashoutComment,
    makeBetComment,
    getHeadersComment,
} from '../templates/bookApiCallTemplates.js'

import {
    apiDoc,
} from '../templates/cppApiCallTemplates.js';
import { json } from 'express';

/*
Validatoin/data
- [X] make `inMemoryDb` `state` for book. File `state.js`
- [X] make `network intercept` to capture data. File `networkIntercept.js`
    - [X] socket data 
    - [X] live data
- [X] make `tracking` to track incoming network data. File `tracking.js`
- [ ] make `processData` functions to format and put data in the `inMemoryDb`. File `processData.js`
- [ ] make `error`s to validate data. File `errors.js`
- [X] make a thread to process `live` data that conforms
- [X] start live working (`start<book>ChildProcess.js`) in `startup.js`

API calls and related functions
- [X] `makeBet` - used for the initial bet and swing arb. File `makeBet.js`.
- [ ] `makeBetPolling` - this may or may not be necessary but we need to know if the bet was successful. File `makeBet.js`.
- [X] `cashout` - api call to cashout a bet. File `cashout.js`.
- [X] `betSlip` - api call to check what betslips exist. File `cashout.js`.
- [ ] `getBetslipsMapByBetId` - not an api call, but takes the `betSlip` data and returns a map by betslip id. File `cashout.js`.
- [ ] `getBetslipId` - not an api call, but gets the betslip from a successful `makeBet` response. File `cashout.js`.
- [X] `settledBets` - get all past and settled bets. File `pastData.js`

Chrome extension
- [ ] add `login` functionality. File `chromeExtension/contentScripts/<book>.js`
- [ ] add check if on live, send message
- [ ] add check if off live, send message
- [ ] add matching urls in `chromeExtension/manifest.js`


TODO

- add generation of chrome extension files
- generate test files
- Add a final todo list for manual updates
- redo the 'fils' object in this file to be an object
- update commandLine template and api template to be more granular so we can update or create one at a time
- update to make it possible to add a new state value and networkIntercept that can update other api calls
- for output of docs add different response states. Failed responsese for example.
- may need to add the ability to save data like some current books.
- add more basic boilerplate for the live data consumption and the socket data consumption in order to make some nuances more clear like hasApostrepheThatWillBreakMakeBetRequest and makeBetRequiredDatRequest and bookSpecific
- √ add generation of network intercept 
- √ add jsdoc example data to functions
- √ add basic error checking for required state data
- √ add index files and
- √ command line tool output
- √ in templates add url segments
- √ make header function call
- √ add saving of the selected files for this output api call config
- √ add output of api documentation in /docs
- √ make sure to add the correct url (for state ex: api.ai.pointsbet.com) to the urls
- √ in the api requests, insert POST bodies where necessary


- add ability to add more api calls and network intercepts

*/

const makeFile = (book, fileName, contents) => {
    const dir = path.join(process.cwd(), '../utils/processDataBooks', book)
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    if (!fs.existsSync(path.join(dir, fileName))) {
        writeFile(path.join(dir, `${fileName}.js`), contents, true)
    }
}

const createFiles = (book, files) => {
    files.forEach(fileObject => {
        const fileName = typeof fileObject.fileName === 'function' ? fileObject.fileName(book) : fileObject.fileName
        const rendered = Mustache.render(fileObject.templates.file, {
            book
        })

        makeFile(book, fileName, rendered)
    })
}

const createGetSet = (func) => async (data) => {
    const fileContents = await getFile(data.file, true)
    // console.log('fileContents', fileContents)
    const content = func({
        ...data,
        fileContents
    })
    try {

        writeFile(data.file, content, true)
    } catch(e) {
        console.log('error', e)
        console.log('data', data, func.toString(), content)
    }
}

const replaceArrowFunction = createGetSet(({
    functionName,
    commentTemplate,
    template,
    isCurried = false,
    fileContents,
    file
} = {}) => {
    if (!functionName) {
        console.log("functionName is required", functionName, file)
        return;
    }
    
    let res = j(fileContents)
        .find(j.VariableDeclaration)
        .filter(node => node.value.declarations[0].id.name === functionName)
        .find(j.ArrowFunctionExpression)
        .filter(node => !isCurried ? true : node.value.body.type === 'ArrowFunctionExpression') // target top level arrow function
        .at(0)
        .replaceWith(path => {
            return template
        })
        .toSource();

    if (!commentTemplate) return res;

    const comment = j.commentBlock(commentTemplate, true, false);
          
    // not great but ok for now
    res = j(res)
        .find(j.VariableDeclaration)
        .filter(node => node.value.declarations[0].id.name === functionName)
        .at(0)
        .forEach(p => {
            const comments = p.node.comments = p.node.comments || [];
            // for now don't add a new comment. we'll assume that the commented added was done programatically
            if (comments.length) return;
            comments.push(comment);
        }).toSource();
  
    
    return res
})

/**
 * This does not make objects that would be the same output of the jscodeshift nodes. 
 * It only taks items with values as arrays or non functions.
 * 
 * @param {JScodeshiftNode} template 
 * @returns 
 */
const templateToObjectIncomplete = (template) => {
    return Object.fromEntries(template.properties
    .filter(node => node.value.type !== 'ArrowFunctionExpression')
    .map(node => {
        const nodeKey = node.key.name
        const nodeVal = node.value.value
        if (node.value.type === 'ArrayExpression') {
            return [nodeKey, node.value.elements.map(node => node.value)]
        }

        return [nodeKey, nodeVal]
    }))
}

const addObjectToExportArr = createGetSet(({
    template,
    fileContents,
    file
} = {}) => {
    try {

      const templateObject = templateToObjectIncomplete(template)
      let found = false
      const outputTemplate = j(fileContents)
        .find(j.ObjectExpression)
        .filter(node => {
            
            // find the object and match prperites to replace if the object exists
            const isFound = node.value.properties
                .filter(node => node.value.type !== 'ArrowFunctionExpression')
                .every(node => {
                    const nodeKey = node.key.name
                    const nodeVal = node.value.value
                    if (node.value.type === 'ArrayExpression') {
                        const elLength = node.value.elements
                        const templateValue = templateObject[nodeKey]

                        if (elLength !== templateValue?.length) return false
                        return node.value.elements.every(node => templateValue.includes(node.value))
                    }

                    return templateObject[nodeKey] === nodeVal
                })

                if (isFound) {
                    found = isFound
                }

                return isFound
                
        }).toSource()

        // basically do nothing 
        if (found) {
            return outputTemplate
        }

        return j(fileContents)
            .find(j.AssignmentExpression)
            .find(j.ArrayExpression)
            .forEach(path => path.get('elements').value.unshift(template))
            .toSource();
    } catch(e) {
        console.log("addObjectToExportArr", e)
        console.log(file, template)
        throw e
    }
})

const getFilePath = (book, fileName) => path.join(process.cwd(), '../utils/processDataBooks', book, `${fileName}.js`)

const assembleUrlBits = (apiCallObj, fullUrl = false) => {
    return apiCallObj.urlBits
        ?.slice(fullUrl ? 0 : 1)
        ?.map(bit => bit[0] === ':' ? '${' + bit.slice(1) + '}' : bit)
        ?.join('/')
}

const parse = (jsonstring) => {
    try {
        return JSON.parse(jsonstring)
    } catch(e) {
        return jsonstring
    }
}

const getBodyForPost = (apiCallObj) => {
    if (apiCallObj?.method?.toLowerCase() !== 'post') return null
    return JSON.stringify(parse(apiCallObj.requestBody), null, 2)
}

const getQueryParams = (apiCallObj) => {
    const query = apiCallObj?.queryParams
    if (!query || !Object.keys(query).length) return null
    return `?${Object.entries(query).map(arr => arr.join('=')).join(',')}`
}

const getApiComment = (apiCallObj) => {
    
    const final = []
    
    if (apiCallObj?.requestBody) {
        const requestBody = JSON.stringify(parse(apiCallObj?.requestBody), null, 2)
        final.push(`
example request body
${requestBody}
        `)
    }
    
    // TODO add fail example
    if (apiCallObj?.body) {
        const responseBody = JSON.stringify(parse(apiCallObj?.body), null, 2)
        final.push(`
Success
${responseBody}
    `)
    }

    return final.map(str => str.split('\n').map(line => ` * ${line}`).join('\n'))
}

const functionTypes = {
    intercept: 'intercept',
    apiCall: 'apiCall'
}

const files = {
    state: {
        fileName: 'state',
        templates: {
            file: stateFileStub,
        },
    },
    networkIntercept: {
        fileName: 'networkIntercepts',
        templates: {
            file: networkInterceptFileStub,
        },
    },
    processData: {
        fileName: 'processData',
        templates: {
            file: processDataFileStub,
        },
    },
    tracking: {
        fileName: 'tracking',
        templates: {
            file: trackingFileStub,
        },
    },
    errors: {
        fileName: 'errors',
        templates: {
            file: errorsFileStub,
        },
    },
    makeBet: {
        fileName: 'makeBet',
        templates: {
            file: makeBetFileStub,
        },
    },
    cashout: {
        fileName: 'cashout',
        templates: {
            file: cashoutFileStub,
        },
    },
    pastData: {
        fileName: 'pastData',
        templates: {
            file: pastDataFileStub,
        }
    },
    processDataLive: {
        fileName: 'processDataLive',
        templates: {
            file: processDataLiveFileStub,
        },
    },
    startChildProcess: {
        fileName: `startChildProcess`,
        templates: {
            file: startChildProcessFileStub,
        },
    },
    getHeadersFile: {
        fileName: `getHeadersFile`,
        templates: {
            file: getHeadersFile,
        },
    },
    apiFileStub: {
        fileName: `api`,
        templates: {
            file: apiFileStub,
        },
    },
    commandLine: {
        fileName: `commandLine`,
        templates: {
            file: commandLineStub,
        },
    },
}

const apiCalls = {
    socketData: {
        name: 'socketData',
        type: functionTypes.intercept,
        description: 'Api call that gets the books socket data on game updates',
        render: (book, apiCallObj) => {
            return addObjectToExportArr({
                functionName: 'socketData',
                template: socketFunction({
                    book,
                    url: assembleUrlBits(apiCallObj, true),
                }),
                file: getFilePath(book, files.networkIntercept.fileName)
            })
        }
    },
    balance: {
        name: 'balance',
        type: functionTypes.intercept,
        description: 'Api call that sends the total balance we have in the book.',
        render: (book, apiCallObj) => {
            return addObjectToExportArr({
                functionName: 'balance',
                template: balanceFunction({
                    book,
                    url: assembleUrlBits(apiCallObj),
                }),
                file: getFilePath(book, files.networkIntercept.fileName)
            })
        }
    },
    auth: {
        name: 'auth',
        type: functionTypes.intercept,
        description: 'Api call that sends the auth token or uses the auth token. This can be any api call that contains the token',
        render: (book, apiCallObj) => {
            return addObjectToExportArr({
                functionName: 'auth',
                template: authFunction({
                    book,
                    url: assembleUrlBits(apiCallObj),
                }),
                file: getFilePath(book, files.networkIntercept.fileName)
            })
        }
    },
    live: {
        name: 'live',
        type: functionTypes.intercept,
        description: 'Api call intercept that gets all the live data so wa can do matchinb against it.',
        render: (book, apiCallObj) => {
            return addObjectToExportArr({
                functionName: 'auth',
                template: liveFunction({
                    book,
                    url: assembleUrlBits(apiCallObj),
                }),
                file: getFilePath(book, files.networkIntercept.fileName)
            })
        }
    },
    makeBet: {
        name: 'makeBet',
        type: functionTypes.apiCall,
        description: 'Api call that makes the bet',
        render: (book, apiCallObj) => {
            return replaceArrowFunction({
                functionName: 'makeBet', 
                commentTemplate: makeBetComment({ jsDocExample: getApiComment(apiCallObj) }),
                template: makeBet({
                    book,
                    url: assembleUrlBits(apiCallObj),
                    body: getBodyForPost(apiCallObj),
                    queryParams: getQueryParams(apiCallObj),
                    method: apiCallObj.method,
                }),
                isCurried: false,
                file: getFilePath(book, files.makeBet.fileName)
            })
        }
    },
    getBetslips: {
        name: 'getBetslips',
        type: functionTypes.apiCall,
        description: 'Api call that gets a list of active bets.',
        render: (book, apiCallObj) => {
            return replaceArrowFunction({
                functionName: 'getBetslips',
                commentTemplate: getBetslipsComment({ jsDocExample: getApiComment(apiCallObj) }),
                template: getBetslips({
                    book,
                    url: assembleUrlBits(apiCallObj),
                    body: getBodyForPost(apiCallObj),
                    queryParams: getQueryParams(apiCallObj),
                    method: apiCallObj.method,
                }),
                isCurried: true,
                file: getFilePath(book, files.cashout.fileName)
            })
        }
    },
    getCashoutData: {
        name: 'getCashoutData',
        type: functionTypes.apiCall,
        description: 'Api call to get cashout information for a specific bet.',
        render: (book, apiCallObj) => {
            return replaceArrowFunction({
                functionName: 'getCashoutData', 
                commentTemplate: getCashoutDataComment({ jsDocExample: getApiComment(apiCallObj) }),
                template: getCashoutData({
                    book,
                    url: assembleUrlBits(apiCallObj),
                    body: getBodyForPost(apiCallObj),
                    queryParams: getQueryParams(apiCallObj),
                    method: apiCallObj.method,
                }),
                isCurried: true,
                file: getFilePath(book, files.cashout.fileName)
            })
        }
    },
    getCashOutDataAndCashout: {
        name: 'getCashOutDataAndCashout',
        type: functionTypes.apiCall,
        description: 'Api call to cashout a specific bet.',
        render: (book, apiCallObj) => {
            return replaceArrowFunction({
                functionName: 'getCashOutDataAndCashout', 
                commentTemplate: getCashOutDataAndCashoutComment({ jsDocExample: getApiComment(apiCallObj) }),
                template: getCashOutDataAndCashout({
                    book,
                    url: assembleUrlBits(apiCallObj),
                    body: getBodyForPost(apiCallObj),
                    queryParams: getQueryParams(apiCallObj),
                    method: apiCallObj.method,
                }),
                isCurried: true,
                file: getFilePath(book,  files.cashout.fileName)
            })
        }
    },
    settledBetQuery: {
        name: 'settledBetQuery',
        type: functionTypes.apiCall,
        description: 'Api call that gets past bets',
        render: (book, apiCallObj) => {
            return replaceArrowFunction({
                functionName: 'settledBetQuery', 
                commentTemplate: settledBetQueryComment({ jsDocExample: getApiComment(apiCallObj) }),
                template: settledBetQuery({
                    book,
                    url: assembleUrlBits(apiCallObj),
                    body: getBodyForPost(apiCallObj),
                    queryParams: getQueryParams(apiCallObj),
                    method: apiCallObj.method,
                }),
                isCurried: true,
                file: getFilePath(book, files.pastData.fileName)
            })
        }
    },
    getHeadersFile: {
        name: 'getHeadersFile',
        type: functionTypes.apiCall,
        description: 'Update header file will get headers for all api calls.',
        render: (book, apiCallObj) => {
            return replaceArrowFunction({
                functionName: 'getHeaders', 
                commentTemplate: getHeadersComment({ jsDocExample: getApiComment(apiCallObj) }),
                // template: '() => console.log("going")',
                template: getHeaders({
                    book,
                    headers: JSON.stringify(apiCallObj.reqHeaders, null, 2)
                    // url: assembleUrlBits(apiCallObj),
                    // body: getBodyForPost(apiCallObj),
                    // queryParams: getQueryParams(apiCallObj),
                    // method: apiCallObj.method,
                }),
                isCurried: false,
                file: getFilePath(book, files.getHeadersFile.fileName)
            })
        }
    },
    settledTransactionsQuery: {
        name: 'settledTransactionsQuery',
        type: functionTypes.apiCall,
        description: 'Api call to get the transaction history',
        render: (book, apiCallObj) => {
            return replaceArrowFunction({
                functionName:  'settledTransactionsQuery', 
                commentTemplate: settledTransactionsQueryComment({ jsDocExample: getApiComment(apiCallObj) }),
                template: settledTransactionsQuery({
                    book,
                    url: assembleUrlBits(apiCallObj),
                    body: getBodyForPost(apiCallObj),
                    queryParams: getQueryParams(apiCallObj),
                    method: apiCallObj.method,
                }),
                isCurried: false,
                file: getFilePath(book,  files.pastData.fileName),
            })
        }
    },
  
}

const generateFiles = async (bookName, notGenerated, generated ) => {

    console.log('Book: ', bookName)
    if (generated.length) {
        console.log('\nAlready generated: ')
        generated.forEach(fileObj => {
            console.log("\t", fileObj.fileName, '.js')
        })
    }

    if (notGenerated.length) {
        console.log('\nWill be generated: ')
        notGenerated.forEach(fileObj => {
            console.log("\t", fileObj.fileName, '.js')
        })
    
        console.log('\n')

        const answersOne = await inquirer.prompt([{
            type: 'confirm',
            name: 'generate',
            message: "Generate these files?",
        }])

        let spinner = null
        if (answersOne.generate) {
            spinner = ora(`Generating files`).start()
            createFiles(bookName, notGenerated)
            spinner.info('Files genearted')
            spinner.succeed()
        }
    }
}

const generateApiFunctions = async (bookName, apiCallNamesToApiCalls) => {
    // console.clear()
    Object.entries(apiCallNamesToApiCalls).forEach(([apiCallName, apiCallObject]) => {
        log(['', apiCallName, apiCallObject.map(obj => obj?.url).join(', ')])
    }) 
    const answersOne = await inquirer.prompt([{
        type: 'confirm',
        name: 'generate',
        message: `Generate the above api calls and insert into files?`,
    }])
 

    if (!answersOne.generate) {
        console.log("Not generated")
        return
    }

    const spinner = ora(`Updating files with new functions`).start()

    const calls = Object.values(apiCalls)
    for (let indx in calls) {
        const apiCallObj = calls[indx]
        spinner.info(`Updating ${apiCallObj.name} in `)
        const apiCallObjsArr = apiCallNamesToApiCalls[apiCallObj.name]
        const apiCallOrCalls = apiCallObjsArr[0]
        if (!apiCallOrCalls) continue
        // const apiCallOrCalls = apiCallObjsArr.length === 1 ? apiCallObjsArr[0] : apiCallObjsArr
        await apiCallObj.render(bookName, apiCallOrCalls)
        spinner.info(`Successfully updated ${apiCallObj.name} in `)
    }

    spinner.succeed('Updating functions complete')
}

const displayApiCalls = (apiCallNamesToApiCalls, namesNotFound, namesFound) => {
    console.clear()
    console.log("Lets gather api calls we will want intercept data from. We'll start with some standards\n")
    console.log("Api calls matched to names")
    Object.entries(apiCallNamesToApiCalls).forEach(([apiCallName, apiCallObject]) => {
        log(['', apiCallName, apiCallObject.map(obj => obj?.url).join(', ')])
    }) 

    console.log('\n')
    if (namesNotFound.length) {
        console.log("Api calls that need matches")
        namesNotFound.forEach(name => {
            if (namesFound.includes(name)) return
            log(['', name, apiCalls[name]?.description])
        })
    } 
    console.log('\n')

}
const gatherAPiCalls = async (currentData) => {
    const apiCallObjects = currentData?.apiCalls
    const apiCallnames = Object.keys(apiCalls)
    const apiCallNamesToApiCalls = currentData?.apiCallNamesToApiCalls || {}
    const namesNotFound = []
    const namesFound = []

    apiCallnames.forEach(apiCallName => {
        apiCallObjects.forEach(apiCallObj => {
            if (apiCallObj.name !== apiCallName) return
            namesFound.push(apiCallName)
            apiCallNamesToApiCalls[apiCallName] = [
                apiCallObj,
                ...apiCallNamesToApiCalls[apiCallName] || [] 
            ]
        })

        if (!apiCallNamesToApiCalls[apiCallName]) {
            namesNotFound.push(apiCallName)
        }
    })


    const promptNames = []
    const promptNameToApiCallMap = apiCallObjects.reduce((final, obj) => {
        const promptName = log([obj.name, obj.url], 0, 20, true)
        promptNames.push(promptName)
        final[promptName] = obj
        return final
    }, {})


    for (let apiCallNameIdx in namesNotFound) {
        displayApiCalls(apiCallNamesToApiCalls, namesNotFound, namesFound)

        const apiCallname = namesNotFound[apiCallNameIdx]
        const apiCall = apiCalls[apiCallname]

        
        const promptType = apiCall.type === 'apiCall' ? 'search-list' : 'search-checkbox'
        console.log(apiCall.description, '\n')
        const answersOne = await inquirer.prompt([{
            type: promptType,
            name: 'selected',
            message: `Select api call for ${apiCallname}`,
            choices: [
                // new inquirer.Separator(),
                ...promptNames
            ]
        }])

        if (answersOne.selected) {
            namesFound.push(apiCallname)
        }

        const apiCallObjects =  !Array.isArray(answersOne.selected) 
            ? [promptNameToApiCallMap[answersOne.selected]]
            : answersOne.selected.map(promptName => promptNameToApiCallMap[promptName])
        apiCallNamesToApiCalls[apiCallname] = apiCallObjects

    }

    displayApiCalls(apiCallNamesToApiCalls, namesNotFound, namesFound)

    return apiCallNamesToApiCalls
}

export const createApiJavascriptTemplates = async(globalObject = {}) => {
    const { bookName } = globalObject?.currentData;
    // globalObject?.currentData.apiCalls.forEach(console.log)
    // console.log(globalObject?.currentData)
    const partitionedObj = {
        generated: [],
        notGenerated: [] 
    }

    const { notGenerated, generated } = Object.values(files).reduce((final, fileObj) => {
        const dir = getFilePath(bookName, fileObj.fileName)

        if (!fs.existsSync(dir)) {
            final.notGenerated.push(fileObj)
        } else {
            final.generated.push(fileObj)
        }

        return final
    }, partitionedObj)

    await generateFiles(bookName, notGenerated, generated)
    await slowToClearAnswer('', 1000);

    const answersOneUpdate = await inquirer.prompt([{
        type: 'confirm',
        name: 'shouldUpdate',
        message: `Create or update api functions?`,
    }])
 
    let apiCallNamesToApiCalls = null
    if (answersOneUpdate.shouldUpdate) {
        apiCallNamesToApiCalls = await gatherAPiCalls(globalObject?.currentData)
        globalObject.currentData.apiCallNamesToApiCalls = apiCallNamesToApiCalls
        await writeBookApiCalls(globalObject.currentData)
    }

    // const answersOne = await inquirer.prompt([{
    //     type: 'confirm',
    //     name: 'registerMore',
    //     message: `Is there more api calls that should be registered?`,
    // }])
 

    // if (answersOne.registerMore) {
    //     // register more
    //     console.log("Not implemented yet")
    // }

    if (apiCallNamesToApiCalls) {
        await generateApiFunctions(bookName, apiCallNamesToApiCalls)
    }

    const answersOneOutputAPIDocs = await inquirer.prompt([{
        type: 'confirm',
        name: 'shouldOutput',
        message: `Output api documentation`,
    }])
 

    if (answersOneOutputAPIDocs.shouldOutput) {
        // register more
        console.log("Not implemented yet")
        const tempPath = path.join(path.resolve(), TEMPLATE_OUTPUT_FOLDER)
        const templateDocOutput = createApiDocs(globalObject)
        const finalReadmePath = path.join(tempPath, 'README.md')

        const spinner = ora('').start()

        spinner.start(`Saving api docs ${finalReadmePath}`)
        try {
            await writeFile(finalReadmePath, templateDocOutput)
            spinner.succeed();
        } catch (e) {
            spinner.fail(`Error writing file docs ${e}`);
        }
    }

    // await slowToClearAnswer('', 2000);
   console.log(`

   There are still steps to complete this.

   Here is a list with completed things checked off. This is from /docs/Architecture and design underpinnings
   Please read that doc to understand how to update and add to the newly generated book.

   Validatoin/data
    - [X] make inMemoryDb state for book. File state.js
    - [X] make network intercept to capture data. File networkIntercept.js
        - [X] socket data 
        - [X] live data
    - [X] make tracking to track incoming network data. File tracking.js
    - [ ] make processData functions to format and put data in the inMemoryDb. File processData.js
    - [ ] make errors to validate data. File errors.js
    - [X] make a thread to process live data that conforms
    - [X] start live working (start<book>ChildProcess.js) in startup.js
    
    API calls and related functions
    - [X] makeBet - used for the initial bet and swing arb. File makeBet.js.
    - [ ] makeBetPolling - this may or may not be necessary but we need to know if the bet was successful. File makeBet.js.
    - [X] cashout - api call to cashout a bet. File cashout.js.
    - [X] betSlip - api call to check what betslips exist. File cashout.js.
    - [ ] getBetslipsMapByBetId - not an api call, but takes the betSlip data and returns a map by betslip id. File cashout.js.
    - [ ] getBetslipId - not an api call, but gets the betslip from a successful makeBet response. File cashout.js.
    - [X] settledBets - get all past and settled bets. File pastData.js
    
    Chrome extension
    - [ ] add login functionality. File chromeExtension/contentScripts/<book>.js
    - [ ] add check if on live, send message
    - [ ] add check if off live, send message
    - [ ] add matching urls in chromeExtension/manifest.js


    TODO:
    - Please check all post and get api functions and ensure the correct params are being passed
    - transform live data that comes in through utils/processDataBooks/<book>/processDataLive.js and ensure it comforms to the data structure in utils/processDataBooks/README.md
    - just like the above, be sure that the socket update function <book>ForSockets in utils/processDataBooks/<book>/processData.js comforms to the data structure in utils/processDataBooks/README.md
    - Add the Chrome extension utilities 
    - be sure that the getHeadersFunction is getting the correct auth information and creating errors BEFORE you test the api calls
    - check the commandline functions in utils/processDataBooks/<book>/commandLine.js to be sure the correct data is sent to the api calls.
    - move the generated documentation to /docs


    You can test most of the api calls through the the command line. 

   
   `)

}

export const nonImportantRequestMethods = apiCall => !['OPTIONS'].includes(apiCall.method)


export const createApiDocs = (data) => {
    const { apiCalls, bookName } = data.currentData;

    const docs = apiCalls
        .filter(apiCall => !!apiCall.name)
        .filter(nonImportantRequestMethods)
        .map(apiCall => {
            const original = apiCall.originObject[0];
            const apiCallsFound = apiCall.originObject.filter(api => Boolean(api.requestBody))
            const apiCallFound = apiCallsFound.reduce((found, api) => {
                if (found?.requestBody?.length || 0 < api.requestBody.length) return api
                return found
            }, null)
            const requestBody = parse(apiCall?.requestBody || apiCallFound?.requestBody)
            const hasResponse = _.isObject(apiCall.body) ?
                exists(apiCall.body) :
                Boolean(apiCall.body)
            const hasRequest = _.isObject(requestBody) ?
                exists(requestBody) :
                Boolean(requestBody)

                
            const hasQueryParams = exists(apiCall.queryParams);
                
            const pairDownArraysForEaseOfBrowsing = (response) => iterate(response, { array: (arr) => arr.slice(0, 2) })
                
            const reqHeaders = Object.entries(apiCall?.reqHeaders || {}).map(arr => arr.join(': ')).join('\n')

            return Mustache.render(apiDoc, {
                bookName,
                reqHeaders,
                url: original.url,
                queryParams: hasQueryParams ? JSON.stringify(apiCall?.queryParams, null, 2) : '',
                queryParamInputOptions: hasQueryParams ? JSON.stringify(apiCall?.queryParamInputOptions, null, 2) : '',
                name: apiCall.name,
                method: apiCall.method,
                response: hasResponse ? JSON.stringify(pairDownArraysForEaseOfBrowsing(parse(apiCall.body)), null, 2) : '',
                request: hasRequest ? JSON.stringify(pairDownArraysForEaseOfBrowsing(requestBody), null, 2) : ''
            });
        })
    docs.unshift(`# ${bookName} API docs (auto generated)`)
    return docs.join('\n')
}