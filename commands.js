import { apiCallOutput } from './src/process/processApiCallOutput.js';
import { execPromise } from './src/utils.js';
import { getEvents } from './src/getEvents.js';

 const externalProcess = (program) => {

    program
        .command('process [path]')
        .description('Options to process api call output')
        .action(apiCallOutput);

    // program
    //     .command('record <url>')
    //     .description('This will run the api recorder')
    //     .action((url) => {
    //         execPromise(`cd ../cy-intercept-example && export URL=${url} && npm start`)
    //     });

    // program
    //     .command('get-events')
    //     .description('Gets all the events and team names from pinnacle and smarkets')
    //     .action(() => {
    //         getEvents()
    //     });
}

export default externalProcess