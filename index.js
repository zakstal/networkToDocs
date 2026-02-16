import { Command } from 'commander';
import externalProcess from './commands.js'

const program = new Command();
program.version('0.0.1');

externalProcess(program)

program.parse(process.argv);

if (program.args.length === 0) {
    console.log('\nYour first step is to run the config option.\n');
    program.help();
}