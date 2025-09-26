import { describe, expect, it } from 'vitest';

import { sanitizeRequestBody } from '../../../schema/schema-sanitize.js';

describe('Schema Sanitization', () => {
    describe('sanitizeRequestBody', () => {
        it('Should sanitize XSS attacks in string values', async () => {
            const req = {
                body: {
                    name: '<script>alert("xss")</script>John',
                    description: 'Hello <img src=x onerror=alert(1)> World',
                },
            };

            const result = await sanitizeRequestBody(req);

            expect(result.body.name).toBe('John');
            expect(result.body.description).toBe('Hello  World');
        });

        it('Should preserve clean strings without HTML', async () => {
            const req = {
                body: {
                    name: 'John Doe',
                    email: 'john@example.com',
                    description: 'Simple text without any HTML',
                },
            };

            const originalBody = req.body;
            const result = await sanitizeRequestBody(req);

            // Should return the same object reference when no changes are needed
            expect(result.body).toBe(originalBody);
            expect(result.body.name).toBe('John Doe');
            expect(result.body.email).toBe('john@example.com');
        });

        it('Should sanitize nested objects', async () => {
            const req = {
                body: {
                    user: {
                        name: '<script>evil()</script>Alice',
                        profile: {
                            bio: 'Clean bio',
                            website: '<iframe src="evil.com"></iframe>example.com',
                        },
                    },
                },
            };

            const result = await sanitizeRequestBody(req);

            expect(result.body.user.name).toBe('Alice');
            expect(result.body.user.profile.bio).toBe('Clean bio');
            expect(result.body.user.profile.website).toBe('example.com');
        });

        it('Should sanitize arrays of strings', async () => {
            const req = {
                body: {
                    tags: ['clean-tag', '<script>alert("xss")</script>malicious', 'another-clean-tag', '<img src=x onerror=alert(1)>image-tag'],
                },
            };

            const result = await sanitizeRequestBody(req);

            expect(result.body.tags).toEqual(['clean-tag', 'malicious', 'another-clean-tag', 'image-tag']);
        });

        it('Should sanitize arrays of objects', async () => {
            const req = {
                body: {
                    items: [
                        {
                            name: 'Clean Item',
                            description: 'Safe description',
                        },
                        {
                            name: '<script>hack()</script>Malicious Item',
                            description: 'Bad <img src=x onerror=alert(1)> description',
                        },
                    ],
                },
            };

            const result = await sanitizeRequestBody(req);

            expect(result.body.items[0].name).toBe('Clean Item');
            expect(result.body.items[0].description).toBe('Safe description');
            expect(result.body.items[1].name).toBe('Malicious Item');
            expect(result.body.items[1].description).toBe('Bad  description');
        });

        it('Should preserve non-string primitive types', async () => {
            const req = {
                body: {
                    age: 25,
                    price: 99.99,
                    active: true,
                    count: 0,
                    rating: null,
                    category: undefined,
                },
            };

            const originalBody = req.body;
            const result = await sanitizeRequestBody(req);

            // Should return the same object reference when no changes are needed
            expect(result.body).toBe(originalBody);
            expect(result.body.age).toBe(25);
            expect(result.body.price).toBe(99.99);
            expect(result.body.active).toBe(true);
            expect(result.body.count).toBe(0);
            expect(result.body.rating).toBe(null);
            expect(result.body.category).toBe(undefined);
        });

        it('Should handle mixed arrays with different types', async () => {
            const req = {
                body: {
                    mixedArray: ['clean string', '<script>alert("xss")</script>dirty string', 42, true, null, { name: '<img src=x onerror=alert(1)>object' }],
                },
            };

            const result = await sanitizeRequestBody(req);

            expect(result.body.mixedArray[0]).toBe('clean string');
            expect(result.body.mixedArray[1]).toBe('dirty string');
            expect(result.body.mixedArray[2]).toBe(42);
            expect(result.body.mixedArray[3]).toBe(true);
            expect(result.body.mixedArray[4]).toBe(null);
            expect(result.body.mixedArray[5].name).toBe('object');
        });

        it('Should handle empty objects and arrays', async () => {
            const req = {
                body: {
                    emptyObject: {},
                    emptyArray: [],
                    nestedEmpty: {
                        obj: {},
                        arr: [],
                    },
                },
            };

            const originalBody = req.body;
            const result = await sanitizeRequestBody(req);

            // Should return the same object reference when no changes are needed
            expect(result.body).toBe(originalBody);
            expect(result.body.emptyObject).toEqual({});
            expect(result.body.emptyArray).toEqual([]);
            expect(result.body.nestedEmpty.obj).toEqual({});
            expect(result.body.nestedEmpty.arr).toEqual([]);
        });

        it('Should handle strings with HTML entities', async () => {
            const req = {
                body: {
                    text1: 'Price: 5 &lt; 10 &amp; 15 &gt; 3',
                    text2: '&quot;Hello World&quot;',
                    text3: '&apos;Single quotes&apos;',
                },
            };

            const result = await sanitizeRequestBody(req);

            expect(result.body.text1).toBe('Price: 5 &lt; 10 &amp; 15 &gt; 3');
            expect(result.body.text2).toBe('&quot;Hello World&quot;');
            expect(result.body.text3).toBe('&apos;Single quotes&apos;');
        });

        it('Should handle complex XSS vectors', async () => {
            const req = {
                body: {
                    vector1: '<svg onload=alert(1)>',
                    vector2: 'javascript:alert("xss")',
                    vector3: '<div onclick="alert(1)">Click me</div>',
                    vector4: '<style>body{background:url("javascript:alert(1)")}</style>',
                    vector5: '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">',
                },
            };

            const result = await sanitizeRequestBody(req);

            expect(result.body.vector1).toBe('');
            expect(result.body.vector2).toBe('');
            expect(result.body.vector3).toBe('Click me');
            expect(result.body.vector4).toBe('');
            expect(result.body.vector5).toBe('');
        });

        it('Should only sanitize strings containing suspicious characters', async () => {
            const req = {
                body: {
                    clean: 'This is a clean string',
                    withAmpersand: 'This & that',
                    withBracket: 'Price < 100 and > 50',
                    normal: 'Regular text without suspicious chars',
                },
            };

            const result = await sanitizeRequestBody(req);

            expect(result.body.clean).toBe('This is a clean string');
            expect(result.body.withAmpersand).toBe('This & that');
            expect(result.body.withBracket).toBe('Price  50');
            expect(result.body.normal).toBe('Regular text without suspicious chars');
        });

        it('Should handle deeply nested structures', async () => {
            const req = {
                body: {
                    level1: {
                        level2: {
                            level3: {
                                level4: {
                                    malicious: '<script>deep_xss()</script>content',
                                    clean: 'safe content',
                                },
                            },
                        },
                    },
                },
            };

            const result = await sanitizeRequestBody(req);

            expect(result.body.level1.level2.level3.level4.malicious).toBe('content');
            expect(result.body.level1.level2.level3.level4.clean).toBe('safe content');
        });

        it('Should handle null and undefined request body', async () => {
            const req1 = { body: null };
            const req2 = { body: undefined };
            const req3 = {};

            const result1 = await sanitizeRequestBody(req1);
            const result2 = await sanitizeRequestBody(req2);
            const result3 = await sanitizeRequestBody(req3);

            expect(result1.body).toBe(null);
            expect(result2.body).toBe(undefined);
            expect(result3.body).toBe(undefined);
        });

        it('Should handle non-object request body', async () => {
            const req1 = { body: 'string body' };
            const req2 = { body: 123 };
            const req3 = { body: true };

            const result1 = await sanitizeRequestBody(req1);
            const result2 = await sanitizeRequestBody(req2);
            const result3 = await sanitizeRequestBody(req3);

            expect(result1.body).toBe('string body');
            expect(result2.body).toBe(123);
            expect(result3.body).toBe(true);
        });

        it('Should preserve object reference when no sanitization is needed', async () => {
            const req = {
                body: {
                    user: {
                        name: 'John',
                        email: 'john@example.com',
                    },
                    items: ['item1', 'item2'],
                    count: 5,
                },
            };

            const originalBody = req.body;
            const originalUser = req.body.user;
            const originalItems = req.body.items;

            const result = await sanitizeRequestBody(req);

            // Should preserve references when no changes are made
            expect(result.body).toBe(originalBody);
            expect(result.body.user).toBe(originalUser);
            expect(result.body.items).toBe(originalItems);
        });

        it('Should handle objects with prototype pollution attempts', async () => {
            const req = {
                body: JSON.parse('{"__proto__": {"polluted": "yes"}}'),
            };
            const originalPolluted = {}.polluted;
            const result = await sanitizeRequestBody(req);
            expect({}.polluted).toBe(originalPolluted);
            expect(result.body.polluted).toBeUndefined();
        });
    });
});
