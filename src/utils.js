import fs from "fs";
import { exec } from 'child_process';
import _ from 'lodash';

export const getFile = (filePath, isSync = false) => {
    if (isSync) {
        const data = fs.readFileSync(filePath)
        return data.toString('utf8')
    }
    return new Promise((resolve, reject) => {
        fs.readFile(filePath, (err, data) => {
            if (err) {
                console.log("err", err)
            }

            resolve(data && data.toString('utf8'))
        })
    })
}

export const writeFile = (filePath, data, isSync = false) => {
    if (isSync) return fs.writeFileSync(filePath, data)
    return new Promise((resolve, reject) => {
        try {
            fs.writeFileSync(filePath, data)
        } catch(e) {
            reject(e)
        }
        resolve(data.toString('utf8'))
    })
}

export const getFilesInDirectory = (filePath) => {
    return new Promise((resolve, reject) => {
        fs.readdir(filePath, (err, files) => {
            if (err) {
                console.log("err", err)
            }

            resolve(files)
        })
    })
}

/**
 *
 */
export const iterate = (objOrArr, callBacks = {}) => {
    if (Array.isArray(objOrArr)) {
        const res = callBacks.array ? callBacks.array(objOrArr) : objOrArr;
        return res.map(val => iterate(val, callBacks))
    }

    if (_.isObject(objOrArr)) {
        const res = callBacks.object ? callBacks.object(objOrArr) : objOrArr;
        return _.mapValues(res, val => iterate(val, callBacks))
    }

    // all other types
    return callBacks.rest ? callBacks.rest(objOrArr) : objOrArr;
}

export const exists = (obj) => {
    if (_.isObject(obj)) {
        return Boolean(Object.keys(obj).length);
    }
    if (_.isArray(obj)) {
        return Boolean(obj.length);
    }

    return Boolean(obj)
}

// https://medium.com/@ali.dev/how-to-use-promise-with-exec-in-node-js-a39c4d7bbf77

/**
 * Executes a shell command and return it as a Promise.
 * @param cmd {string}
 * @return {Promise<string>}
 */
export function execPromise(cmd) {

    return new Promise((resolve, reject) => {
        exec(cmd, (error, stdout, stderr) => {
            if (error) {
                reject(error)
            }
            resolve(stdout ? stdout : stderr);
        });
    });
}

const parse = json => {
    try {
        return JSON.parse(json)
    } catch (e) {
        // should be a string
        return json;
    }
}

export async function execRequest(cmd) {
    return parse(await execPromise(cmd))
}

/**
 * https://gist.github.com/Yimiprod/7ee176597fef230d1451
 *
 * Deep diff between two object, using lodash
 * @param  {Object} object Object compared
 * @param  {Object} base   Object to compare with
 * @return {Object}        Return a new object who represent the diff
 */
export function difference(object, base) {
    function changes(object, base) {
        return _.transform(object, function(result, value, key) {
            if (!_.isEqual(value, base[key])) {
                result[key] = (_.isObject(value) && _.isObject(base[key])) ? changes(value, base[key]) : value;
            }
        });
    }
    return changes(object, base);
}