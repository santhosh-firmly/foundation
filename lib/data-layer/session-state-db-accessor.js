import _ from 'lodash';
import BaseObject from '../base-object.js';
import SessionStateAzureBlobAccessor from './session-state-az-blob-accessor.js';

const scope = 'session-state-db-accessor';
/**
 * Class for saving and retrieving session state information
 */
export default class SessionStateDbAccessor extends BaseObject {
    constructor(config, env, context, shopId, domain) {
        super(config, env, context);
        this.shopId = shopId;
        this.domain = domain;
        this.userId = this.getSmartFlowUserId();
        this.appId = this.context.appId;
        this.sessionStateAzureBlobAccessor = new SessionStateAzureBlobAccessor(config, env, context);
    }

    /**
     * Returns the cookieMap from merging the originalCookies and responseCookies
     * @param {json} originalCookies
     * @param {json} responseCookies
     */
    _mergeCookies(originalCookies, responseCookies) {
        const cookieMap = {};
        _.each(originalCookies, (cookie) => {
            cookieMap[cookie.key] = cookie;
        });
        _.each(responseCookies, (cookie) => {
            cookieMap[cookie.key] = cookie;
        });

        return _.values(cookieMap);
    }

    /**
     * Clear cookies and checkoutStates
     */
    async clearStates() {
        this.cookies = [];
        this.sessionStates = this.sessionStates ? { cart_id: this.sessionStates.cart_id } : {};
        await this.saveCookies([]);
        await this.saveCheckoutStates({});
    }

    /**
     * Save cookies on Blob Accessor
     * @param {json} cookies
     */
    async saveCookies(cookies) {
        this.cookies = this._mergeCookies(this.cookies || [], cookies);
        const result = await this.sessionStateAzureBlobAccessor.updateCookies(this.shopId, this.userId, this.cookies, this.domain);
        return result;
    }

    /**
     * Save checkout states or remove it from blob storage if finishState is true
     * @param {json} states
     * @param {boolean} inMemorySaveOnly
     * @param {boolean} finishState
     */
    async saveCheckoutStates(states, inMemorySaveOnly = false, finishState = false) {
        if (inMemorySaveOnly) {
            return {};
        }
        if (finishState) {
            try {
                await this.sessionStateAzureBlobAccessor.deleteBlob(this.shopId, this.userId, this.domain, 'Cookies');
            } catch (e) {
                this.log(scope, 'saveCheckoutStates', e);
            }

            const updateOrderStatesResult = await this.sessionStateAzureBlobAccessor.updateOrderStates(
                states.cart_id, this.shopId, this.userId, states, this.domain,
            );
            return updateOrderStatesResult;
        }
        const updateSessionStatesResult = await this.sessionStateAzureBlobAccessor.updateSessionStates(
            states.cart_id, this.shopId, this.userId, states,
        );
        return updateSessionStatesResult;
    }

    /**
     * Get cookies from local or Blob Accessor
     */
    async getCookies() {
        try {
            if (this.cookies) {
                return this.cookies;
            }
            this.cookies = await this.sessionStateAzureBlobAccessor.getCookiesByShopIdAndUserId(this.shopId, this.userId, this.domain);

            return this.cookies;
        } catch (e) {
            return null;
        }
    }

    /**
     * Get current checkout states from local or Blob Accessor
     */
    async getCheckoutStates() {
        try {
            if (this.sessionStates) {
                return this.sessionStates;
            }
            this.sessionStates = await this.sessionStateAzureBlobAccessor.getSessionStatesByShopIdAndUserId(this.shopId, this.userId);

            return this.sessionStates;
        } catch (e) {
            return {};
        }
    }
}
