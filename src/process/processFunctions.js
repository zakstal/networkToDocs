import ora from 'ora';
import path from 'path';
import inquirer from 'inquirer';
import deepmerge from 'deepmerge'
import chalk from 'chalk';
import { createTree } from './duplicateUrlFinder.js';
import { createBaseApiTemplates, createApiDocs } from './createApiTemplates.js';
import { getFile, writeFile, getFilesInDirectory } from '../utils.js';
import searchList from 'inquirer-search-list'
inquirer.registerPrompt('search-list', searchList);



export const TOP_KEY_IN_RAW_RECORD_OBJ = 'all api calls';
export const OUTPUT_FOLDER = 'apiOutput';
export const TEMPLATE_OUTPUT_FOLDER = 'defaultTemplateOutput';
export const PLACE_HOLDER_TEXT = '--';

export const slowToClearAnswer = async(text, timeout = 2000) => {
    text && console.log(text);
    return new Promise((resolve) => {
        setTimeout(() => {
            console.clear()
            resolve();
        }, timeout)
    })
}


export const mergeConfigs = async (globalObject) => {
    const defaultPath = path.join(path.resolve(), OUTPUT_FOLDER);
    const files = await getFilesInDirectory(defaultPath);

    const answers = await inquirer.prompt([{
        type: 'checkbox',
        name: 'fileNames',
        message: "Select a file to load.",
        choices: files
    }, ])

    if (!answers.fileNames.length) return

    console.log(answers.fileNames)

    const answers2 = await inquirer.prompt([{
        type: 'confirm',
        name: 'confirm',
        message: "Merge these two files? This action is non-destructive and will create a new file.",
        choices: files
    }, ])

    if (!answers2.confirm) return;

    const spinner = ora('Loading').start()
    try {
        
        const fileNamePaths = answers.fileNames.map(fileName => path.join(path.resolve(), OUTPUT_FOLDER, fileName))
        const configsJSON = await Promise.all(fileNamePaths.map(fileName => getFile(fileName)))
        const configs = configsJSON.map(JSON.parse)
        const merged = deepmerge(...configs)

        globalObject.currentData = merged
        await writeBookApiCalls(globalObject.currentData, true)
        spinner.succeed();
    } catch (e) {
        console.log('e', e)
        // spinner.fail(`Error loading file ${e}`)
    }

    return;
}


export const load = async(filePath, globalObject = {}) => {
    const __dirname = path.resolve();
    const defaultPath = path.join(__dirname, '../', 'apiRecordedData.json');
    const spinner = ora(`Getting ${filePath}`).start()

    spinner.info('Loading file')
    const file = filePath || defaultPath;
    const data = await getFile(file);
    spinner.succeed('File loaded');

    globalObject.isRawRecording = !Boolean(filePath);
    globalObject.currentData = JSON.parse(data);

    if (!globalObject.isRawRecording && !globalObject.currentData.path) {
        globalObject.currentData.path = filePath.split('/').reverse()[0];
        writeBookApiCalls(globalObject.currentData)
    }

    globalObject.currentFile = file;

    return data;
}

export const loadExisting = async(globalObject = {}) => {
    const defaultPath = path.join(path.resolve(), OUTPUT_FOLDER);
    const files = await getFilesInDirectory(defaultPath);

    const answers = await inquirer.prompt([{
        type: 'list',
        name: 'fileName',
        message: "Select a file to load.",
        choices: files
    }, ])

    const spinner = ora('Loading').start()
    try {
        const fileNamePath = path.join(path.resolve(), OUTPUT_FOLDER, answers.fileName);
        await load(fileNamePath, globalObject)
        spinner.succeed();
    } catch (e) {
        spinner.fail(`Error loading file ${e}`)
    }

    return;
}

export async function  writeBookApiCalls (outObject, isNew = false) {
    const spinner = ora('Saving current data').start()

    if (!outObject.path) {
        console.log('date or path required to save data')
    }

    if (isNew || !outObject.path) {
        const date = new Date().toISOString();
        outObject.path = `${outObject.bookName}-${date}.json`.replace(/[ |-|(|)|:]/g, "_")
    }
    
    const putPath = path.join(path.resolve(), OUTPUT_FOLDER, outObject.path)

    try {
        await writeFile(putPath, JSON.stringify(outObject))
        spinner.succeed();
    } catch (e) {
        console.log('e', e)
        spinner.fail(`Error writing file ${e}`);
    }
}

export const seeAllUrlsRaw = (globalObject, topKey = TOP_KEY_IN_RAW_RECORD_OBJ) => {
    const data = globalObject.currentData || {};
    const routes = globalObject.isRawRecording ? data[topKey].routes : data.apiCalls;
    routes.forEach(route => {
        console.log(` ${chalk.green.bold('url')}:       ${chalk.grey(route.url)}`)
        console.log(` ${chalk.green.bold('status')}:    ${chalk.grey(route.status)}\n`)
    })
}

export const getBaseUrl = (url) => {
    const tlds = ['com', 'edu', 'org', 'co'];
    const tld = tlds.find(tld => url.indexOf(tld) !== -1);
    if (!tld) return
    const leftMostIndex = url.indexOf(tld);
    const endIndexOfBase = leftMostIndex + tld?.length;
    return url.slice(0, endIndexOfBase)
}

export const seeAllBaseUrlsRaw = (globalObject, topKey = TOP_KEY_IN_RAW_RECORD_OBJ) => {
    const data = globalObject.currentData;
    const routes = globalObject.isRawRecording ? data[topKey].routes : data.apiCalls;
    return Object.keys(routes.reduce((obj, route) => {
        const baseUrl = getBaseUrl(route.url);
        if (baseUrl) {
            obj[baseUrl] = baseUrl;
        }
        return obj;
    }, {}))
}

export const getRoutesWeCarAbout = (routes, urlsToIncludeArr) => {
    return routes.filter(route => {
        const shouldInclude = urlsToIncludeArr.some(url => route.url.indexOf(url) !== -1)
        return shouldInclude
    });
}

export const removeFileTypes = (routes, types = ['.js', '.css', '.map']) => {
    return routes.filter(route => {
        return !types.some(type => new RegExp(`${type}$`).test(route.url))
    });
}

const viewJson = (data) => {
    try {
        return JSON.stringify(JSON.parse(data), null, 2)
    } catch(e) {
        return data;
    }
}
export const exploreData = async(data) => {
    let shouldExit = false;
    let isJson = false
    const stack = [data];
    while (!shouldExit) {
        let last = stack[0];
        console.clear();
        console.log("\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n--------------------")
        console.log(isJson ? viewJson(last): last)
        console.log('----------------------')
        isJson = false
        const answers = await inquirer.prompt([{
            type: 'input',
            name: 'selection',
            message: 'Enter key or index or, b - back, e - exit, j - view as json'
        }])

        const selection = answers.selection.trim();
        console.log("selection", selection)
        console.clear()
        if (['b', 'back'].includes(selection) && stack.length > 1) {
            stack.shift();
            continue;
        }
        if (['e', 'exit'].includes(selection)) {
            shouldExit = true;
            continue;
        }
        
        if (['j', 'json'].includes(selection)) {
            isJson = true
        }

        if (/\d/.test(selection)) {
            stack.unshift(last[Number(selection)])
        }

        if (/\w/.test(selection) && last[selection]) {
            stack.unshift(last[selection])
        }
    }

    console.clear();
}

export const createApiCppTemplates = async(globalObject = {}) => {
    const templateOutput = createBaseApiTemplates(globalObject)
    const templateDocOutput = createApiDocs(globalObject)
    const name = globalObject.currentData.bookName

    const answersOne = await inquirer.prompt([{
        type: 'confirm',
        name: 'viewOutput',
        message: "Template generated. View output?",
    }])

    if (answersOne.viewOutput) {
        console.log(templateOutput)
    }

    const tempPath = path.join(path.resolve(), TEMPLATE_OUTPUT_FOLDER)
    const answers = await inquirer.prompt([{
            type: 'input',
            name: 'fileName',
            message: "Choose a file name? file type will be stripped.",
            default () {
                return `${name}Api`;
            },
        },
        {
            type: 'input',
            name: 'filePath',
            message: "Choose a path to put your folder?",
            default () {
                return tempPath;
            },
        },
    ])

    const fileName = answers.fileName.split('.')[0] + '.h';
    const filePath = answers.filePath;
    const finalPath = path.join(tempPath, fileName)
    const finalReadmePath = path.join(tempPath, 'README.md')

    const spinner = ora(`Saving current data to ${finalPath}`).start()
    try {
        await writeFile(finalPath, templateOutput)
        spinner.succeed();
    } catch (e) {
        spinner.fail(`Error writing file ${e}`);
    }

    spinner.start('Saving current docs')
    try {
        await writeFile(finalReadmePath, templateDocOutput)
        spinner.succeed();
    } catch (e) {
        spinner.fail(`Error writing file ${e}`);
    }

}

export const nonImportantRequestMethods = apiCall => !['OPTIONS'].includes(apiCall.method)

export const seeAllRawUrls = async (globalObject) => {
    let routes = globalObject.currentData[TOP_KEY_IN_RAW_RECORD_OBJ]?.routes;
    routes = routes ? routes : globalObject.currentData.apiCalls
    const filteredRoutes = removeFileTypes(routes).filter(nonImportantRequestMethods);

    const tree = {}
    const actions = createTree(tree);
    filteredRoutes.forEach(actions.setNode);

    const deDupedRoutes = actions.getSameUrls();
    const choices = deDupedRoutes.map(route => ({
        name: [
            route.url,
            route.originObject.length > 1 && route.paramCount ? route.originObject[0].url : null
        ].filter(Boolean).join('\t\t\nOriginal ex: ')
    }))

    let keepAsking = true
    while (keepAsking) {

        const answers = await inquirer.prompt([{
            type: 'search-list',
            name: 'url',
            message: "Select url",
            choices: choices
        }, ])

        const route = deDupedRoutes.find(routeObj => routeObj.url === answers.url)

        const answers2 = await inquirer.prompt([{
            type: 'input',
            name: 'selection',
            message: 'Explore data or exit: d - data, e - exit'
        }])

        if (answers2.selection === 'd') {
            await exploreData(route)
        }
        
        if (answers2.selection === 'e') {
            keepAsking = false
            continue;
        }

    }
}

export const processNewRecord = async(globalObject = {}, topKey = TOP_KEY_IN_RAW_RECORD_OBJ) => {
    const data = globalObject.isRawRecording ?
        globalObject :
        globalObject.currentData
    const baseUrls = seeAllBaseUrlsRaw(globalObject);

    const answers = await inquirer.prompt([{
            type: 'input',
            name: 'bookName',
            message: "What is the name of the book?",
            default () {
                return data.bookName || '';
            },
        },
        {
            type: 'search-list',
            name: 'apiUrl',
            message: "What is the base api url",
            choices: baseUrls
        },
        {
            type: 'search-checkbox',
            name: 'additionalUrls',
            message: "Select any additional urls you may want to track.",
            choices: baseUrls.map(url => ({ name: url }))
        },
    ])


    const allUrlsWeWant = [answers.apiUrl, ...answers.additionalUrls];
    const routes = getRoutesWeCarAbout(globalObject.currentData[topKey].routes, allUrlsWeWant);
    const filteredRoutes = removeFileTypes(routes).filter(nonImportantRequestMethods);

    const tree = {}
    const actions = createTree(tree);
    filteredRoutes.forEach(actions.setNode);
    const deDupedRoutes = actions.getSameUrls();

    const choices = deDupedRoutes.map(route => ({
        name: [
            route.url,
            route.originObject.length > 1 && route.paramCount ? route.originObject[0].url : null
        ].filter(Boolean).join('\t\t\nOriginal ex: ')
    }))
    const answersTwo = await inquirer.prompt([{
        type: 'checkbox',
        name: 'finalUrls',
        message: "Select any you wish to remove.",
        choices: choices
    }, ])

    const apiCalls = deDupedRoutes.filter(route => {
        return !answersTwo.finalUrls.includes(route.url) && !answers.additionalUrls.includes(route.url)
    })

    const outObject = {
        bookName: answers.bookName,
        apiUrl: answers.apiUrl,
        otherUrls: answers.additionalUrls,
        apiCalls,
        originalRecording: globalObject.currentData
    }

    globalObject.currentConfigData = outObject

    await writeBookApiCalls(outObject)

    globalObject.currentData = outObject;
    globalObject.isRawRecording = false;

    for (let routeIndex in outObject.apiCalls) {
        console.clear();
        console.log(chalk.magenta(` ${Number(routeIndex) + 1} of ${outObject.apiCalls.length}\n`))
        const route = outObject.apiCalls[routeIndex];
        const answersThree = await inquirer.prompt([{
            type: 'input',
            name: 'name',
            message: `
Add a name for this api call. This will be used later when writing to a file.
If its the same api call with different params name it the same thing.
Leave blank to remove.

${chalk.green.bold('url')}:          ${route.url}
${chalk.green.bold('currentName')}:  ${route.name || PLACE_HOLDER_TEXT}

        \n`,
        }])
        route.url.replace('https://', '').split('/').forEach((str, i) => {
            console.log(i, str)
        })

        const answersFour = await inquirer.prompt([{
            type: 'input',
            name: 'params',
            message: `
Does it have url params?
if so, list the index and name separated by a space. Multiple params separate by comas. Press enter to continue if n/a.
ex:
http://test.com/param1/user/prame2
ex: 1 param1, 3 param2\n`

        }])

        // update the urlBits (the url split by slash) to use received param names
        route.params = answersFour.params.length ? answersFour.params.split(',').map(arr => arr.trim().split(' ')) : null
        if (route.params) {
            route.params.forEach(([index, paramName]) => {
                route.urlBits[Number(index)] = `:${paramName}`;
            })

            route.paramCount = route.params.length
        }
        route.name = answersThree.name
    }

    // remove api calls without a name.
    outObject.apiCalls.filter(route => Boolean(route.name))

    await writeBookApiCalls(outObject);

    await slowToClearAnswer('Processing complete!', 3000);
}