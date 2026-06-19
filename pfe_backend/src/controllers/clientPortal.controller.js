const clientPortalService = require('../services/clientPortal.service');

class ClientPortalController {
    constructor() {
        this.dashboard = this.dashboard.bind(this);
        this.listFavorites = this.listFavorites.bind(this);
        this.addFavorite = this.addFavorite.bind(this);
        this.removeFavorite = this.removeFavorite.bind(this);
        this.favoriteStatus = this.favoriteStatus.bind(this);
        this.trackSearchEvent = this.trackSearchEvent.bind(this);
        this.updateProfile = this.updateProfile.bind(this);
        this.changePassword = this.changePassword.bind(this);
    }

    getClientId(req) {
        return req.auth?.clientId || req.actor?.clientId || req.client?.id || null;
    }

    async dashboard(req, res, next) {
        try {
            const clientId = this.getClientId(req);
            const data = await clientPortalService.getDashboard(clientId, req.query.limit);

            res.json({
                success: true,
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    async listFavorites(req, res, next) {
        try {
            const clientId = this.getClientId(req);
            const data = await clientPortalService.listFavorites(clientId);

            res.json({
                success: true,
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    async addFavorite(req, res, next) {
        try {
            const clientId = this.getClientId(req);
            const data = await clientPortalService.addFavorite(clientId, req.body.property_id);

            res.status(201).json({
                success: true,
                message: 'Property added to favorites',
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    async removeFavorite(req, res, next) {
        try {
            const clientId = this.getClientId(req);
            const result = await clientPortalService.removeFavorite(clientId, req.params.propertyId);

            res.json({
                success: true,
                message: result.removed ? 'Property removed from favorites' : 'Property was not in favorites',
                data: result,
            });
        } catch (error) {
            next(error);
        }
    }

    async favoriteStatus(req, res, next) {
        try {
            const clientId = this.getClientId(req);
            const data = await clientPortalService.getFavoriteStatus(clientId, req.params.propertyId);

            res.json({
                success: true,
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    async trackSearchEvent(req, res, next) {
        try {
            const clientId = this.getClientId(req);
            const data = await clientPortalService.trackSearchEvent(clientId, req.body);

            res.status(201).json({
                success: true,
                message: 'Search event tracked',
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    async updateProfile(req, res, next) {
        try {
            const clientId = this.getClientId(req);
            const data = await clientPortalService.updateProfile(
                clientId,
                {
                    ...req.body,
                    ip: req.ip,
                    userAgent: req.get('user-agent'),
                },
                req.file || null
            );

            if (data?.verification_required) {
                return res.json({
                    success: true,
                    message: 'Verification code sent to your new email. Enter it to confirm email change.',
                    data,
                });
            }

            return res.json({
                success: true,
                message: 'Profile updated successfully',
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    async changePassword(req, res, next) {
        try {
            const clientId = this.getClientId(req);
            await clientPortalService.changePassword(clientId, req.body);

            res.json({
                success: true,
                message: 'Password changed successfully',
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new ClientPortalController();
