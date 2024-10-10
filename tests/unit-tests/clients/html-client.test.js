import { describe, expect, it, vi } from 'vitest';
import { tryConsume } from '../../../utils/stream.js';
import {
    htmlGetContent,
    htmlGetAttribute,
    htmlGetComment,
    htmlExtractOptionsFromElement,
    htmlGetMultipleAttribute,
} from '../../../clients/html-client.js';

const htmlResponse = "<html><head><script>I'm inside of a script tag</script></head></html>";
const htmlWithCommentResponse = "<html><body><p><!-- I'm a comment --></p></body></html>";
const htmlWithOptionResponse = `<html><body><select><option class="Some Class" id ="some_id"  value="some_value"></option></select></body></html>`;
const htmlEncodedResponse =
    "<html><head><script>I'm inside of a script tag and I have encoded things like &amp; and &#36;</script></head></html>";
const htmlResponseWithAttribute = '<html><body><div data-test="I\'m an attribute"></div></body></html>';
const htmlResponseWithMultipleAttribute = '<html><body><div data-test="I\'m an attribute" test="test"></div></body></html>';
const htmlResponseWithEncodedAttribute =
    '<html><body><div data-test="I\'m an attribute with special chars like &lt; and &#39;"></div></body></html>';

describe('html-client', () => {
    describe('htmlGetMultipleAttribute', () => {
        it('should extract multiple attributes from an HTML tag', async () => {
            const callbackFunction = vi.fn();

            await tryConsume(
                new HTMLRewriter()
                    .on('div[data-test]', htmlGetMultipleAttribute(['data-test', 'test'], callbackFunction))
                    .transform(new Response(htmlResponseWithMultipleAttribute)).body,
            );

            expect(callbackFunction).toHaveBeenCalled();
            expect(callbackFunction).toHaveBeenCalledWith({
                'data-test': "I'm an attribute",
                test: 'test',
            });
        });
    });
    describe('htmlGetAttribute', () => {
        it('should extract the content of an HTML tag', async () => {
            const callbackFunction = vi.fn();

            await tryConsume(
                new HTMLRewriter()
                    .on('div[data-test]', htmlGetAttribute('data-test', callbackFunction))
                    .transform(new Response(htmlResponseWithAttribute)).body,
            );

            expect(callbackFunction).toHaveBeenCalled();
            expect(callbackFunction).toHaveBeenCalledWith("I'm an attribute");
        });

        it('should decode HTML encoded strings', async () => {
            const callbackFunction = vi.fn();

            await tryConsume(
                new HTMLRewriter()
                    .on('div[data-test]', htmlGetAttribute('data-test', callbackFunction))
                    .transform(new Response(htmlResponseWithEncodedAttribute)).body,
            );

            expect(callbackFunction).toHaveBeenCalled();
            expect(callbackFunction).toHaveBeenCalledWith("I'm an attribute with special chars like < and '");
        });
    });

    describe('htmlGetContent', () => {
        it('should extract the content of an HTML tag', async () => {
            const callbackFunction = vi.fn();

            await tryConsume(new HTMLRewriter().on('script', htmlGetContent(callbackFunction)).transform(new Response(htmlResponse)).body);

            expect(callbackFunction).toHaveBeenCalled();
            expect(callbackFunction).toHaveBeenCalledWith("I'm inside of a script tag");
        });

        it('should decode HTML encoded strings', async () => {
            const callbackFunction = vi.fn();

            await tryConsume(
                new HTMLRewriter().on('script', htmlGetContent(callbackFunction)).transform(new Response(htmlEncodedResponse)).body,
            );

            expect(callbackFunction).toHaveBeenCalled();
            expect(callbackFunction).toHaveBeenCalledWith("I'm inside of a script tag and I have encoded things like & and $");
        });
    });

    describe('htmlGetComment', () => {
        it('should extract the comments of an HTML tag', async () => {
            const callbackFunction = vi.fn();

            await tryConsume(
                new HTMLRewriter().on('p', htmlGetComment(callbackFunction)).transform(new Response(htmlWithCommentResponse)).body,
            );

            expect(callbackFunction).toHaveBeenCalled();
            expect(callbackFunction).toHaveBeenCalledWith("I'm a comment");
        });
    });

    describe('htmlExtractOptions', async () => {
        it('Should extract a list of element attributes of each option within an element', async () => {
            let result;
            const callbackFunction = vi.fn().mockImplementationOnce((rest) => {
                result = rest;
            });
            const rewriter = new HTMLRewriter();
            htmlExtractOptionsFromElement(rewriter, '#some_id', callbackFunction);

            await tryConsume(rewriter.transform(new Response(htmlWithOptionResponse)).body);
            expect(callbackFunction).toHaveBeenCalledOnce();
            expect(result).toEqual([
                {
                    class: 'Some Class',
                    id: 'some_id',
                    value: 'some_value',
                },
            ]);
        });
    });
});
