/// <reference path="../pb_data/types.d.ts" />

// App-wide: cron expressions are read in this zone, so "30 3 * * *" is 03:30 in Prague
// whatever the server's zone.
$app.cron().setTimezone(new Timezone('Europe/Prague'));

cronAdd('order-retention', '30 3 * * *', () => {
   const { deleteExpiredOrders } = require(`${__hooks}/lib/services/order-retention.js`);
   try {
      $app.logger().info('Expired orders deleted', 'count', deleteExpiredOrders($app, new Date()));
   } catch (error) {
      $app.logger().error('Order retention failed', 'error', String(error));
   }
});
