import { ShipmentFulfillmentType } from './enums.js';

export function getFulfillmentTypeObject(typeId) {
    switch (typeId) {
        case ShipmentFulfillmentType.SCHEDULED_DELIVERY:
            return {
                id: ShipmentFulfillmentType.SCHEDULED_DELIVERY,
                name: 'Scheduled Delivery',
                description: 'Choose a delivery date and time',
            };
        case ShipmentFulfillmentType.PICKUP_IN_STORE:
            return {
                id: ShipmentFulfillmentType.PICKUP_IN_STORE,
                name: 'Store Pickup',
                description: 'Pick up your items at a nearby store',
            };
        case ShipmentFulfillmentType.SHIP_TO_ADDRESS:
        default:
            return {
                id: ShipmentFulfillmentType.SHIP_TO_ADDRESS,
                name: 'Ship to Address',
                description: 'Standard shipping to your address',
            };
    }
}
