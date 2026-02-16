import { createTree } from './duplicateUrlFinder.js';
import jest from 'jest';

describe('Duplicate url finder', () => {
    it('finds duplicate urls', async() => {

        const nodeTree = {};
        const actions = createTree(nodeTree);

        /**
         * remove the https:// and split on slash
         * notTree is keyed by the above array value string with the index
         * https:///test.com/one/two/thing will show up as
         *
         * nodeTree {
         *   one1: ...,
         *   two2: ...,
         *   thing: ...,
         * }
         */

        const url1 = {
            testName: 'url1',
            url: "https://test.com/event/234/same",
        }
        const url2 = {
            testName: 'url2',
            url: "https://test.com/event/123/same?yes=no",
        }
        const url2a = {
            testName: 'url2a',
            url: "https://test.com/event/123/same/?go=no",
        }
        const url3 = {
            testName: 'url3',
            url: "https://test.com/event/go/on",
        }
        const url4 = {
            testName: 'url4',
            url: "https://test.com/event",
        }

        actions.setNode(url1);
        actions.setNode(url2);
        actions.setNode(url2a);
        actions.setNode(url3);
        actions.setNode(url4);

        expect(nodeTree.same3.originObject).toEqual([url1, url2, url2a])
        expect(nodeTree.event1.originObject).toEqual([url4])
        expect(nodeTree.on3.originObject).toEqual([url3])


        const allUrls = actions.getSameUrls();

        expect(allUrls[0].url).toEqual('https://test.com/event')
        expect(allUrls[1].url).toEqual('https://test.com/event/:param/same')
        expect(allUrls[2].url).toEqual('https://test.com/event/go/on')

        expect(allUrls[0].urlBits).toEqual(['test.com', 'event']);
        expect(allUrls[1].urlBits).toEqual(['test.com', 'event', ':param', 'same']);
        expect(allUrls[2].urlBits).toEqual(['test.com', 'event', 'go', 'on']);

        expect(allUrls[0].originObject.length).toEqual(1);
        expect(allUrls[1].originObject.length).toEqual(3);
        expect(allUrls[2].originObject.length).toEqual(1);
    })
})