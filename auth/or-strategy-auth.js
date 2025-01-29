export default function orStrategyAuth(...strategies) {
    if (strategies.length === 0) {
        throw new Error('No strategies provided');
    }

    return async (context) => {
        let lastError;
        for (const strategy of strategies) {
            try {
                await strategy(context);
                return;
            } catch (error) {
                lastError = error;
            }
        }

        throw lastError;
    };
}
