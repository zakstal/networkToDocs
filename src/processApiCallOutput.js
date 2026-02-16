import ora from 'ora';
import path from 'path';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { createTree } from './duplicateUrlFinder.js';

// import exec from '../utils/execPromise';
import { getFile, writeFile, getFilesInDirectory } from './utils.js';
import { createBaseApiTemplates } from './createApiTemplates.js';

const TOP_KEY_IN_RAW_RECORD_OBJ = 'all api calls';
const OUTPUT_FOLDER = 'apiOutput';
const PLACE_HOLDER_TEXT = '--';

const slowToClearAnswer = async(text, timeout = 2000) => {
    text && console.log(text);
    return new Promise((resolve) => {
        setTimeout(() => {
            console.clear()
            resolve();
        }, timeout)
    })
}

const globalObject = {
    currentFile: null,
    currentData: null,
    currentConfigData: null,
    isRawRecording: false,
}

const load = async(filePath, globalObject = {}) => {
    const __dirname = path.resolve();
    const defaultPath = path.join(__dirname, '../../', 'apiRecordedData.json');
    const spinner = ora(`Getting ${filePath}`).start()

    spinner.info('Loading file')
    const file = filePath || defaultPath;
    const data = await getFile(file);
    spinner.succeed('File loaded');

    globalObject.currentData = JSON.parse(data);
    globalObject.currentFile = file;
    globalObject.isRawRecording = !Boolean(filePath);

    return data;
}

const loadExisting = async() => {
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

const writeBookApiCalls = async(outObject) => {
    const spinner = ora('Saving current data').start()
    const putPath = path.join(path.resolve(), OUTPUT_FOLDER, outObject.bookName)

    try {
        await writeFile(`${putPath}.json`, JSON.stringify(outObject))
        spinner.succeed();
    } catch (e) {
        spinner.fail(`Error writing file ${e}`);
    }
}

const seeAllUrlsRaw = (globalObject, topKey = TOP_KEY_IN_RAW_RECORD_OBJ) => {
    const data = globalObject.currentData || {};
    const routes = globalObject.isRawRecording ? data[topKey].routes : data.apiCalls;
    routes.forEach(route => {
        console.log(` ${chalk.green.bold('url')}:       ${chalk.grey(route.url)}`)
        console.log(` ${chalk.green.bold('status')}:    ${chalk.grey(route.status)}\n`)
    })
}

const getBaseUrl = (url) => {
    const tlds = ['com', 'edu', 'org', 'co'];
    const tld = tlds.find(tld => url.indexOf(tld) !== -1);
    const leftMostIndex = url.indexOf(tld);
    const endIndexOfBase = leftMostIndex + tld.length;
    return url.slice(0, endIndexOfBase)
}

const seeAllBaseUrlsRaw = (globalObject, topKey = TOP_KEY_IN_RAW_RECORD_OBJ) => {
    const data = globalObject.currentData;
    const routes = globalObject.isRawRecording ? data[topKey].routes : data.apiCalls;
    return Object.keys(routes.reduce((obj, route) => {
        const baseUrl = getBaseUrl(route.url);
        obj[baseUrl] = baseUrl;
        return obj;
    }, {}))
}

const getRoutesWeCarAbout = (routes, urlsToIncludeArr) => {
    return routes.filter(route => {
        return urlsToIncludeArr.some(url => route.url.indexOf(url) !== -1)
    });
}

const removeFileTypes = (routes, types = ['.js', '.css', '.map']) => {
    return routes.filter(route => {
        return !types.some(type => new RegExp(`${type}$`).test(route.url))
    });
}

const exploreData = async(data) => {
    let shouldExit = false;
    const stack = [data];
    while (!shouldExit) {
        let last = stack[0];
        console.clear();
        console.log(last)
        console.log('----------------------')
        const answers = await inquirer.prompt([{
            type: 'input',
            name: 'selection',
            message: 'Enter key or index or, b - back, e - exit'
        }])

        const selection = answers.selection.trim();
        console.log("selection", selection)
        if (['b', 'back'].includes(selection) && stack.length > 1) {
            stack.shift();
            continue;
        }
        if (['e', 'exit'].includes(selection)) {
            shouldExit = true;
            continue;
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

const processNewRecord = async(globalObject = {}, topKey = TOP_KEY_IN_RAW_RECORD_OBJ) => {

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
            type: 'list',
            name: 'apiUrl',
            message: "What is the base api url",
            choices: baseUrls
        },
        {
            type: 'checkbox',
            name: 'additionalUrls',
            message: "Select any additional urls you may want to track.",
            choices: baseUrls.map(url => ({ name: url }))
        },
    ])


    const allUrlsWeWant = [answers.apiUrl, ...answers.additionalUrls];
    const routes = getRoutesWeCarAbout(globalObject.currentData[topKey].routes, allUrlsWeWant);
    const filteredRoutes = removeFileTypes(routes);

    const tree = {}
    const actions = createTree(tree);
    filteredRoutes.forEach(actions.setNode);
    const deDupedRoutes = actions.getSameUrls();

    // console.log('tree', tree)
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

    const apiCalls = deDupedRoutes.filter(route => !answersTwo.finalUrls.includes(route.url))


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
        }
        route.name = answersThree.name
    }

    outObject.apiCalls.filter(route => Boolean(route.name))

    await writeBookApiCalls(outObject);

    const answersFive = await inquirer.prompt([{
        type: 'confirm',
        name: 'crateTemplates',
        message: "Create .",
        choices: choices
    }, ])

    await slowToClearAnswer('Processing complete!', 3000);
}

const defaultOptions = {
    message: '',
    informationUIFunction: () => {
        const fileName = globalObject.currentFile;
        const isRaw = globalObject.isRawRecording;
        const booKName = globalObject.currentData && globalObject.currentData.bookName || PLACE_HOLDER_TEXT
        console.log(`\n`)
        console.log('Current file:\n')
        console.log(` ${chalk.greenBright.bgBlack.bold('  path  ')}:   ${chalk.grey(fileName || PLACE_HOLDER_TEXT)}`)
        console.log(` ${chalk.greenBright.bgBlack.bold('  name  ')}:   ${chalk.grey(isRaw ? 'new recording' : booKName)}`)
        console.log(`\n\n`)
    },
    choices: {
        process: {
            message: 'Process most recent api record',
            requires: () => {
                if (globalObject.currentData) {
                    return null;
                }

                return defaultOptions.choices.load
            },
            choices: {},
            function: async() => processNewRecord(globalObject)
        },
        data: {
            message: 'Data',
            requires: () => {
                if (globalObject.currentData) {
                    return null;
                }

                return defaultOptions.choices.load
            },
            choices: () => {
                const explore = data => ({
                    viewOutput: {
                        message: 'Full output.',
                        function: async() => console.log(data),
                        choices: {},
                    },
                    explore: {
                        message: 'Explore the data',
                        function: async() => exploreData(data),
                        choices: {},
                    }
                })

                if (globalObject.isRawRecording) {
                    return {
                        seeRaw: {
                            message: 'See current raw data.',
                            choices: explore(globalObject.currentData),
                        },
                    }
                }

                return {
                    seeAll: {
                        message: 'See current api calls.',
                        choices: explore(globalObject.currentData.apiCalls)
                    },
                    marketing: {
                        message: 'See entire api object.',
                        choices: explore(globalObject.currentData),
                    }
                }
            },
        },
        urls: {
            message: 'Urls--',
            requires: () => {
                if (globalObject.currentData) {
                    return null;
                }

                return defaultOptions.choices.load
            },
            choices: {
                seeAll: {
                    message: 'See all',
                    function: async() => seeAllUrlsRaw(globalObject),
                    choices: {},
                },
                marketing: {
                    message: 'See all root urls',
                    choices: {},
                },
                marketing: {
                    message: 'See marketing urls',
                    choices: {},
                }
            },
        },
        load: {
            message: 'Load config',
            choices: {
                loadCurrent: {
                    message: 'Load current recording?',
                    choices: {},
                    function: async(filePath) => await load(filePath, globalObject)
                },
                loadExisting: {
                    message: 'Load and existing config?',
                    choices: {},
                    function: loadExisting,
                },
            },
        },
        what: {
            message: 'what is this and how does it work',
            choices: {},
            function: () => {
                console.clear();

                console.log(`
                This is a helper library to make getting api calls from books easier.
                To make a recording go to:

                $ cd/cy-intercept-example && npx cypress open

                This will open up a browser window that will record any actions you take.
                The interface is built off of cypress automated testing.

                Any new recordings will be record over old ones.

                Recordings will show up in cy-intercept-example/mocks/record.json.

                These recordings can be loaded and parsed here. This can output c++ api calls and cli.
              `)
            }
        },
    }
}
const mainSelection = async(options = defaultOptions) => {
    if (options.informationUIFunction) {
        options.informationUIFunction();
    }
    const choices = typeof options.choices === 'function' ? options.choices() : options.choices;
    const answers = await inquirer.prompt([{
        type: options.type || 'rawlist',
        name: options.name || 'overallTodo',
        message: options.message || 'What do you want to do?',
        choices: Object.values(choices).map(choice => {
            if (choice.message) {
                return choice.message;
            }
            return choice;
        })
    }, ])

    console.clear();
    const todoFind = Object.entries(choices).find(([key, valObj]) => answers.overallTodo === valObj.message);

    if (!todoFind) {
        await slowToClearAnswer('Option does\'nt exist or there was a problem')
        mainSelection(defaultOptions);
        return;
    }

    let todo = todoFind[1];
    const requiredTodo = todo.requires ? todo.requires() : todo;
    todo = requiredTodo ? requiredTodo : todo;

    if (todo && todo.function) {
        await todo.function();
    }

    if (typeof todo.choices === 'function' || Object.values(todo.choices).length) {
        mainSelection(todo);
        return;
    }

    mainSelection(defaultOptions);
}

export const apiCallOutput = async(filePath) => {

    const spinner = ora('Starting').start()
    load(filePath);
    spinner.succeed();
    await slowToClearAnswer('');
    mainSelection(defaultOptions);


}