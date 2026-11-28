# Code review: CW-106, three copies of one idea

The coupon worked on every screen, and changing it meant changing it three times. Here is the reference approach, so you can compare it with yours.

## Why the code was like that

- The drawer was written first. The cart page needed the same and got a copy; the checkout got a copy of the copy.
- Each copy was renamed to fit its file, which made the three look like three different things. A search for one variable name finds one screen.
- Nothing was broken, so nothing forced anyone to stop and bring them together. Duplication is paid for later, when a change reaches two copies out of three.

## Why the reference is a good shape

- The hook has one job: the state and the actions of the cart's coupon. It knows the store and the API, and nothing about forms or markup.
- `apply` takes a string. Each screen decides how the code is typed and submitted; the hook does not care.
- The server's words reach the customer unchanged, from one place. The next change of wording is one edit.
- The screens lost about twenty lines each and say what they mean: "this screen has a coupon".
- The behavior tests did not need to change, which is the proof that this was a refactoring and not a rewrite.

## Compare with your refactoring

- Did you move the copies into a plain function (not a hook) that takes `setError` and `dispatch` as arguments? The three screens still own the state and must wire it the same way; the duplication only got thinner.
- Did the hook keep the `FormEvent` in `apply`? It now depends on how one screen builds its form, and a screen with a different input (a button with a preset code, say) cannot use it.
- Did you put the refusal message in the Redux store so the three screens share it? Then a code refused in the drawer shows its error on the cart page too. The refusal belongs to the field where the code was typed; only the accepted coupon is shared.
- Did a screen keep its own call to `validateCoupon` "just for now"? That is the copy that will be forgotten next time.
- Did the wording of a message or the order of the steps change on the way (the error cleared at a different moment, the code no longer trimmed)? A refactoring that changes behavior is two changes in one commit, and the second one was not reviewed by anyone.
- Did you run the tests after each screen, or once at the end? When they fail at the end, all three screens are suspects.
