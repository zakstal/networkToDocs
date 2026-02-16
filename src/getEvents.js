import ora from 'ora';
import path from 'path';
import inquirer from 'inquirer';
import { execPromise, execRequest } from './utils.js';

const smarketsVPNLocation = {
        code: 'mlt',
        name: 'malta'
    } // malta


const pinnacleSessionKey = 'QW5aPTfkOpulrSqo5P0B7Upv7cX39ID9'
const pinnacleApiKey = 'CmX2KcMrXuFmNg6YFbmTxE0y9CIrOi0R'

const pinnacleVPNLocation = {
        code: 'swe',
        name: 'sweden'
    } // sweden

const getGeoLocation = async() => {
    return execRequest(`curl https://apis.quantcast.mgr.consensu.org/geoip`)
}


const insureCorrectVPNLocation = async(local, callback) => {
    const location = await getGeoLocation()
    console.log('location', location)
    if (location.country !== local.code) {
        console.log(`Location is incorrect, please choose navigate to ${local.name}`)
        const answersOne = await inquirer.prompt([{
            type: 'confirm',
            name: 'res',
            message: "Changed location?",
        }])
        if (answersOne.res === 'n') {
            throw 'Must be on correct vpn to access this market'
        }
        callback(local, callback);
    }
}

const pinnacleLiveSports = async() => {
    await insureCorrectVPNLocation(pinnacleVPNLocation, pinnacleLiveSports);
    return execRequest(`curl 'https://api.arcadia.pinnacle.com/0.1/sports/live' \
    -H 'authority: api.arcadia.pinnacle.com' \
    -H 'sec-ch-ua: " Not A;Brand";v="99", "Chromium";v="96", "Google Chrome";v="96"' \
    -H 'x-device-uuid: d210ac91-29036646-fb68a666-80249476' \
    -H 'sec-ch-ua-mobile: ?0' \
    -H 'user-agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/96.0.4664.110 Safari/537.36' \
    -H 'content-type: application/json' \
    -H 'accept: application/json' \
    -H 'x-session: ${pinnacleSessionKey}' \
    -H 'x-api-key: ${pinnacleApiKey}' \
    -H 'sec-ch-ua-platform: "macOS"' \
    -H 'origin: https://www.pinnacle.bet' \
    -H 'sec-fetch-site: cross-site' \
    -H 'sec-fetch-mode: cors' \
    -H 'sec-fetch-dest: empty' \
    -H 'referer: https://www.pinnacle.bet/' \
    -H 'accept-language: en-US,en;q=0.9' \
    -H 'if-modified-since: Mon, 03 Jan 2022 18:13:36 GMT' \
    --compressed`)
}

const pinnacleLiveEvents = async(sportId) => {
    await insureCorrectVPNLocation(pinnacleVPNLocation, pinnacleLiveEvents);
    return execRequest(`curl 'https://api.arcadia.pinnacle.com/0.1/sports/${sportId}/matchups/live?withSpecials=false' \
    -H 'authority: api.arcadia.pinnacle.com' \
    -H 'sec-ch-ua: " Not A;Brand";v="99", "Chromium";v="96", "Google Chrome";v="96"' \
    -H 'x-device-uuid: d210ac91-29036646-fb68a666-80249476' \
    -H 'sec-ch-ua-mobile: ?0' \
    -H 'user-agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/96.0.4664.110 Safari/537.36' \
    -H 'content-type: application/json' \
    -H 'accept: application/json' \
    -H 'x-session: ${pinnacleSessionKey}' \
    -H 'x-api-key: ${pinnacleApiKey}' \
    -H 'sec-ch-ua-platform: "macOS"' \
    -H 'origin: https://www.pinnacle.bet' \
    -H 'sec-fetch-site: cross-site' \
    -H 'sec-fetch-mode: cors' \
    -H 'sec-fetch-dest: empty' \
    -H 'referer: https://www.pinnacle.bet/' \
    -H 'accept-language: en-US,en;q=0.9' \
    --compressed`)
}

const smarketsLive = async(sportId) => {
    await insureCorrectVPNLocation(smarketsVPNLocation, smarketsLive);
    return execRequest(`curl 'https://api.smarkets.com/v0/navigation/?timezone_offset=-60' \
    -H 'authority: api.smarkets.com' \
    -H 'user-agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/96.0.4664.110 Safari/537.36' \
    -H 'accept: */*' \
    -H 'origin: https://smarkets.com' \
    -H 'sec-fetch-site: same-site' \
    -H 'sec-fetch-mode: cors' \
    -H 'sec-fetch-dest: empty' \
    -H 'referer: https://smarkets.com/' \
    -H 'accept-language: en-US,en;q=0.9' \
    --compressed`)
}



const getPinnacleLiveEvents = async() => {
    const sports = await pinnacleLiveSports()
    const events = await Promise.all(
        sports
        .map(sport => pinnacleLiveEvents(sport.id))
    ).then(events => events.flat())

    return {
        sports,
        events,
    }
}

const getSmarketsLiveEvents = async() => {

    return await smarketsLive();
}

export const getEvents = async() => {

    // const pinnacleRes = await getPinnacleLiveEvents();
    const smarketsRes = await getSmarketsLiveEvents();
    console.log('res', smarketsRes)
}