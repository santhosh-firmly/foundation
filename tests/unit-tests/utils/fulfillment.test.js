import { describe, expect, it } from 'vitest';

import { ShipmentFulfillmentType } from '../../../utils/enums.js';
import { getFulfillmentTypeObject } from '../../../utils/fulfillment.js';

describe('Fulfillment Utils', () => {
    describe('getFulfillmentTypeObject', () => {
        it('should return correct object for SCHEDULED_DELIVERY', () => {
            const result = getFulfillmentTypeObject(ShipmentFulfillmentType.SCHEDULED_DELIVERY);

            expect(result).toEqual({
                id: ShipmentFulfillmentType.SCHEDULED_DELIVERY,
                name: 'Scheduled Delivery',
                description: 'Choose a delivery date and time',
            });
        });

        it('should return correct object for PICKUP_IN_STORE', () => {
            const result = getFulfillmentTypeObject(ShipmentFulfillmentType.PICKUP_IN_STORE);

            expect(result).toEqual({
                id: ShipmentFulfillmentType.PICKUP_IN_STORE,
                name: 'Store Pickup',
                description: 'Pick up your items at a nearby store',
            });
        });

        it('should return correct object for SHIP_TO_ADDRESS', () => {
            const result = getFulfillmentTypeObject(ShipmentFulfillmentType.SHIP_TO_ADDRESS);

            expect(result).toEqual({
                id: ShipmentFulfillmentType.SHIP_TO_ADDRESS,
                name: 'Ship to Address',
                description: 'Standard shipping to your address',
            });
        });

        it('should return SHIP_TO_ADDRESS object for unknown type', () => {
            const result = getFulfillmentTypeObject('UNKNOWN_TYPE');

            expect(result).toEqual({
                id: ShipmentFulfillmentType.SHIP_TO_ADDRESS,
                name: 'Ship to Address',
                description: 'Standard shipping to your address',
            });
        });

        it('should return SHIP_TO_ADDRESS object for undefined input', () => {
            const result = getFulfillmentTypeObject(undefined);

            expect(result).toEqual({
                id: ShipmentFulfillmentType.SHIP_TO_ADDRESS,
                name: 'Ship to Address',
                description: 'Standard shipping to your address',
            });
        });

        it('should return SHIP_TO_ADDRESS object for null input', () => {
            const result = getFulfillmentTypeObject(null);

            expect(result).toEqual({
                id: ShipmentFulfillmentType.SHIP_TO_ADDRESS,
                name: 'Ship to Address',
                description: 'Standard shipping to your address',
            });
        });

        it('should return SHIP_TO_ADDRESS object for empty string', () => {
            const result = getFulfillmentTypeObject('');

            expect(result).toEqual({
                id: ShipmentFulfillmentType.SHIP_TO_ADDRESS,
                name: 'Ship to Address',
                description: 'Standard shipping to your address',
            });
        });
    });
});
