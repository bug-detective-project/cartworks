import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { currentUser, requireUser } from '../auth.ts';
import { today } from '../clock.ts';
import { Order } from '../entities/Order.ts';
import { ReturnItem } from '../entities/ReturnItem.ts';
import { ReturnRequest } from '../entities/ReturnRequest.ts';
import { ConflictError, NotFoundError, UnprocessableError } from '../errors.ts';
import { heldByReturns, loadOrder, returnView } from '../orders.ts';
import { requestRefundCents, returnMessage, returnProblem } from '../returns.ts';
import { filled } from '../text.ts';

/** A customer asks to send back items of a delivered order. The shop's team decides (see the admin routes). */
export function returnRoutes(dataSource: DataSource): Router {
  const router = Router();

  router.post('/orders/:id/returns', requireUser(dataSource), async (req, res) => {
    const user = currentUser(res);
    const id = Number(req.params.id);
    const { items } = req.body as { items: { orderItemId: number; quantity: number }[]; reason: string };
    const { reason } = filled({ reason: (req.body as { reason: string }).reason }, { reason: 'Tell us why you are returning it' });

    // The same line twice in one request counts together.
    const wanted = new Map<number, number>();
    for (const item of items) {
      wanted.set(item.orderItemId, (wanted.get(item.orderItemId) ?? 0) + item.quantity);
    }

    // The order is locked while what is left to return is checked and the request is written:
    // two requests for the same units wait for each other, and the second sees what the first holds.
    const request = await dataSource.transaction(async (manager) => {
      // Only who bought asks for a return. For anyone else, the team included, the order is not there.
      const mine = await manager.findOne(Order, { where: { id, userId: user.id }, lock: { mode: 'pessimistic_write' } });
      if (!mine) {
        throw new NotFoundError('Order not found');
      }
      const order = (await loadOrder(manager, id))!;
      const held = heldByReturns(order);
      const lines = [...wanted].map(([orderItemId, quantity]) => {
        const bought = order.items.find((item) => item.id === orderItemId);
        if (!bought) {
          throw new UnprocessableError({ items: 'This item is not part of the order' });
        }
        return { bought, quantity };
      });
      const problem = returnProblem(
        order,
        lines.map((line) => ({ quantity: line.quantity, bought: line.bought.quantity, alreadyReturned: held.get(line.bought.id) ?? 0 })),
        today(),
      );
      if (problem) {
        throw new ConflictError(returnMessage(problem));
      }
      const promised = order.returns.filter((candidate) => candidate.status !== 'refused').reduce((sum, candidate) => sum + candidate.refundCents, 0);
      const saved = await manager.save(
        manager.create(ReturnRequest, {
          orderId: order.id,
          status: 'requested',
          reason,
          refundCents: requestRefundCents(
            order,
            lines.map((line) => ({ item: line.bought, returned: line.quantity })),
            promised,
          ),
          requestedOn: today(),
          decidedOn: null,
        }),
      );
      saved.items = await manager.save(lines.map((line) => manager.create(ReturnItem, { returnRequestId: saved.id, orderItemId: line.bought.id, quantity: line.quantity })));
      return saved;
    });
    res.status(201).json(returnView(request));
  });

  return router;
}
