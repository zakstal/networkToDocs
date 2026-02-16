import { getUrlStr, getRootUrls, getQueryParamStr } from './createApiTemplates.js';
import jest from 'jest';

describe('Create templates', () => {
    it('Puts together a url from urlBits', async() => {
        const bits = ['test.com', 'test', 'users', ':userParam', 'faces'];

        const str = getUrlStr(bits);

        const expected = '"/test/users" + userParam + "/faces"'
        expect(str).toEqual(expected);
    })

    it('Gets the base url and creates a name', async() => {
        const apiCalls = [{
                rootUrl: 'https://api.test.com',
            },
            {
                rootUrl: 'https://test.com'
            },
        ];

        const outputObj = getRootUrls(apiCalls);

        const expected = {
            'https://api.test.com': 'apiTestCom',
            'https://test.com': 'testCom',
        }

        expect(outputObj).toEqual(expected);
    })

    it('Transforms query params to useful strings', async() => {
        // these have already been processed into an object
        const queryParams = {
            param1: 'my string',
            param2: 123,
            param3: 1.22,
            param4: 'true',
            param5: 'false',
        }

        const { argStr, queryStr } = getQueryParamStr(queryParams);

        const expectedArgStr = 'std::string param1, int param2, float param3, bool param4, bool param5'
        const expectedQueryStr = ' + "?param1=" + param1 + "&param2=" + param2 + "&param3=" + param3 + "&param4=" + param4 + "&param5=" + param5'

        expect(argStr).toEqual(expectedArgStr);
        expect(queryStr).toEqual(expectedQueryStr);
    })
})