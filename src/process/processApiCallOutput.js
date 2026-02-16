import inquirer from 'inquirer';
import chalk from 'chalk';

import {
    slowToClearAnswer,
    load,
    loadExisting,
    seeAllUrlsRaw,
    exploreData,
    processNewRecord,
    createApiCppTemplates,
    seeAllRawUrls,
    mergeConfigs,
    PLACE_HOLDER_TEXT,
} from './processFunctions.js';

import { createApiJavascriptTemplates } from './generateNewBookFiles.js'

const globalObject = {
    currentFile: null,
    currentData: null,
    currentConfigData: null,
    isRawRecording: false,
}

let defaultOptions = {};

const generateNewBookFiles = {
    message: 'Generate new book default files'
} 
const process = {
    message: 'Process most recent api record',
    requires: () => {
        if (globalObject.currentData) {
            return null;
        }

        return defaultOptions.choices.loadData
    },
    choices: {},
    function: async() => processNewRecord(globalObject)
}

const data = {
    message: 'Data',
    requires: () => {
        if (globalObject.currentData) {
            return null;
        }

        return defaultOptions.choices.loadData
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
}

const urls = {
    message: 'Urls',
    requires: () => {
        if (globalObject.currentData) {
            return null;
        }

        return defaultOptions.choices.loadData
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
}

const searchUrls = {
    message: 'Search Raw url',
    requires: () => {
        if (globalObject.currentData) {
            return null;
        }

        return defaultOptions.choices.loadData
    },
    function: async() => seeAllRawUrls(globalObject),
}

const createTemplates = {
    message: 'Templates',
    requires: () => {


        if (globalObject.currentData) {
            return null;
        }

        return defaultOptions.choices.loadData
    },
    choices: {
        seeAll: {
            message: 'Create api call c++ files from current api calls.',
            requires: () => {
                if (globalObject.isRawRecording || !globalObject.currentData) {
                    console.log(chalk.bgBlack.magentaBright.bold(' This requires already processed data.\n Load a configuration or parse a new Recording.\n'))
                    return defaultOptions
                }

                return null;
            },
            function: async() => createApiCppTemplates(globalObject),
            choices: {},
        },
        newBook: {
            message: 'Create files and api calls for new book.',
            requires: () => {
                if (globalObject.isRawRecording || !globalObject.currentData) {
                    console.log(chalk.bgBlack.magentaBright.bold(' This requires already processed data.\n Load a configuration or parse a new Recording.\n'))
                    return defaultOptions
                }

                return null;
            },
            function: async() => createApiJavascriptTemplates(globalObject),
            choices: {},
        },
        marketing: {
            message: 'Create api call docs README.md.',
            choices: {},
        },
    },
}

const mergeOutputConfig = {
    message: 'Merge configs',
    choices: {},
    function: async() => mergeConfigs(globalObject),
}

const loadData = {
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
            function: async() => loadExisting(globalObject),
        },
    },
}

const what = {
    message: 'what is this and how does it work?',
    choices: {},
    function: () => {
        console.clear();

        console.log(`
This is a helper library to make getting api calls from books easier.
To make a recording go to:

$ npm run hit snr

This will open up a browser window that will record any api from actions you take.

Any new recordings will be record over old ones.

Recordings will show up in ./apiRecordedData.json.

The raw recroding will then need to be processed wich is manual.
Three things happen during processing
- all the api calls are deduped and dups are consolodated
- you name the api calls
- you add names for params

Once the raw api calls are processed you can then create templates from them with the 'Template' command.

You can also view and exlpore the processed data object to see the api calls and how its structred. 

A template for a new book will output
- API docs README
- book api calls and place them in the processDataBooks files under the book name
- command line functions

You can re-run the template generation command if needed without issue.

Once the a new book template is complted there is still work to be done in order for the new book to be viable, however,
you can run the application with the new book. Just update the config.js books key with the new book. 
        `)
    }
}

defaultOptions = {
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
        process,
        loadData,
        data,
        searchUrls,
        urls,
        createTemplates,
        mergeOutputConfig,
        what,
    }
}


/**
 * This is a cyclical command line UI. It will always go back to the main menu.
 * Just add to the config above to add to the menu. Menus can go as deep as you want,
 * but keep it as shallow as you can.
 */
const mainSelection = async(options = defaultOptions) => {
    if (options.informationUIFunction) {
        options.informationUIFunction();
    }
    const choices = typeof options.choices === 'function' ? options.choices() : options.choices;
    const answers = await inquirer.prompt([{
        pageSize: 10,
        type: options.type || 'rawlist',
        name: options.name || 'overallTodo',
        message: options.message || 'What do you want to do?',
        choices: [...Object.values(choices).map(choice => {
                if (choice.message) {
                    return choice.message;
                }
                return choice;
            }),

        ]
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
        try {
            await todo.function();
        } catch(e) {
            console.log("error", e)
        }
    }

    if (typeof todo.choices === 'function' || Object.values(todo?.choices || {})?.length) {
        mainSelection(todo);
        return;
    }

    mainSelection(defaultOptions);
}

export const apiCallOutput = async(filePath) => {
    console.clear();
    mainSelection(defaultOptions);
}