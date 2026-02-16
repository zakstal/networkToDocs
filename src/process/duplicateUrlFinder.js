import _ from 'lodash';
import queryString from 'query-string';

const BLANK = 'BLANK'
const createNode = (name = 'root') => ({
    name,
    originObject: [],
    children: [],
    parent: null,
    visitCount: 0,
    protocol: null
})

const mergeNodes = (node1, node2) => {
    node1.originObject = [...node1.originObject, ...node2.originObject];
    node1.children = [...node1.children, ...node2.children];
}

const getFullUrl = (currentNode) => {
    let node = currentNode;
    let url = [];
    let paramCount = 0;
    const visitCount = node.visitCount;



    while (node.name !== 'root') {
        const isFinalParam = !node.children.length && /\d/.test(node.name) // if a final param has a number, assume its a param
        const isParam = (node.visitCount < visitCount) || isFinalParam;
        if (isParam) {
            paramCount += 1;
        }

        url.unshift(isParam ? `:param` : node.name);
        node = node.parent;
    }

    return {
        url: url.join('/').replace(BLANK, ''),
        urlBits: url.map(text => text !== BLANK ? text : ''),
        paramCount,
    }
}

const findLargest = (arr) => {
    return arr.reduce((found, api) => {
        if (found?.body?.length < api.body.length) return api
        return found
    }, arr[0])
}

const getOriginalObjectData = (originObjects) => {
    const allQueryParams = originObjects
        .map(route => route.url.split('?')) // split url on query ?
        .map(arr => arr.length === 2 ? arr[1] : null) // get the query str
        .filter(Boolean)
        .map(queryParam => queryString.parse(queryParam))


    const queryParams = allQueryParams.reduce((obj, paramObj) => _.merge(obj, paramObj), {})
    const queryParamInputOptions = allQueryParams.reduce((obj, paramObj) => {
        Object.entries(paramObj).forEach(([key, value]) => {
            if (obj[key]) {
                !obj[key].includes(value) && obj[key].push(value);
            } else {
                obj[key] = [value];
            }

        })

        return obj
    }, {});

    if (originObjects.length === 1) {
        const originalObj = findLargest(originObjects);
        return {
            bodyDiffers: false,
            reqHeadersDiffer: false,
            reqHeaders: originalObj.reqHeaders,
            body: originalObj.body,
            requestBody: originalObj.requestBody,
            method: originalObj.method,
            queryParams,
            queryParamInputOptions,
        }
    }

    const originalObj1 = findLargest(originObjects);
    return {
        bodyDiffers: _.isEqual(...originObjects),
        reqHeadersDiffer: _.isEqual(...originObjects),
        reqHeaders: originalObj1.reqHeaders,
        body: originalObj1.body,
        requestBody: originalObj1.requestBody,
        method: originalObj1.method,
        queryParams,
        queryParamInputOptions,
    }
}

const findEmptyName = (nodeMap, textPiece) => {
    for (var i = 0; i < 10000; i++) {
        if (!nodeMap[textPiece + i]) return textPiece + i
    }

    throw Error('findEmptyName - could not find an empty name')
}
export const createTree = (nodeMap = {}) => {
    const root = createNode();
    const currentNode = root;

    const setNode = (originObject) => {
        let url = originObject.url

        let [finalUrl, query] = url.replace('http://', '').replace('https://', '').replace('wss://', '').split("?");

        const protocol = ['https', 'http', 'wss'].find(proto => url.includes(proto))

        const slashedSplitArray = finalUrl.replace(/\/$/, '').split('/');

        let currentNode = root;

        slashedSplitArray.forEach((textPieceIn, i) => {
            const textPiece = !Boolean(textPieceIn) ? BLANK : textPieceIn
            const isEnd = slashedSplitArray.length - 1 === i;

            let foundNode = currentNode.children.find(node => node.name === textPiece);

            if (!foundNode) {
                foundNode = createNode(textPiece);
                const nodeName = findEmptyName(nodeMap, textPiece)
                nodeMap[nodeName] = foundNode;


                currentNode.children.push(foundNode);
                foundNode.parent = currentNode;
            }

            foundNode.visitCount += 1;

            if (isEnd) {
                foundNode.originObject.push(originObject)
            }

            currentNode = foundNode;
        })

        currentNode.protocol = protocol
    }

    const getSameUrls = () => {
        const originObjects = Object.values(nodeMap)
            .filter(node => Boolean(node.originObject.length))
            .map(node => {
                const { url, urlBits, paramCount } = getFullUrl(node);
                return {
                    url: `${node.protocol}://${url}`,
                    rootUrl: `${node.protocol}://${urlBits[0]}`,
                    urlBits,
                    paramCount,
                    originObject: node.originObject,
                    ...getOriginalObjectData(node.originObject)
                }
            });
        const found = new Set()

       return originObjects.reduce((arr, urlObj) => {
            if(!found.has(urlObj.url)) {
                found.add(urlObj.url)
                arr.push(urlObj)
            }
            return arr
       }, [])
    }

    return {
        setNode,
        getSameUrls,
        nodeMap,
    }
}