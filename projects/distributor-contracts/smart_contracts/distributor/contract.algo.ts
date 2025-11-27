import {
  Account,
  assert,
  assertMatch,
  Asset,
  Contract,
  Global,
  GlobalState,
  gtxn,
  itxn,
  OnCompleteAction,
  TransactionType,
  Txn,
  uint64,
} from '@algorandfoundation/algorand-typescript'
import { methodSelector } from '@algorandfoundation/algorand-typescript/arc4'

type Destination = [Account, uint64]

export class Distributor extends Contract {
  amount = GlobalState<uint64>({ key: 'amount', initialValue: 0 })

  public optin(asset: Asset) {
    itxn
      .assetTransfer({
        xferAsset: asset.id,
        assetReceiver: Global.currentApplicationAddress,
        assetAmount: 0,
      })
      .submit()
  }

  public sendAsset(destinations: Destination[]) {
    assert(Txn.groupIndex > 0, 'ERR:INVALID_GROUP_INDEX')

    if (Txn.groupIndex === 1) {
      this.validateFirstAxfer()
    } else {
      this.validatePreviousAppCall()
    }

    const asset = gtxn.AssetTransferTxn(0).xferAsset
    let totalAmount: uint64 = 0
    for (const [account, amount] of destinations as Readonly<Destination[]>) {
      itxn
        .assetTransfer({
          xferAsset: asset.id,
          assetReceiver: account,
          assetAmount: amount,
        })
        .submit()
      totalAmount += amount
    }

    if (Txn.groupIndex === Global.groupSize - 1) {
      const initialAmount = gtxn.AssetTransferTxn(0).assetAmount
      const totalSent: uint64 = totalAmount + this.amount.value
      assert(initialAmount === totalSent, 'ERR:UNDERSPEND')
      this.amount.value = 0
    } else {
      this.amount.value = this.amount.value + totalAmount
    }
  }

  private validateFirstAxfer() {
    assertMatch(
      gtxn.AssetTransferTxn(0),
      {
        type: TransactionType.AssetTransfer,
        assetReceiver: Global.currentApplicationAddress,
      },
      'ERR:PREV_NOT_ASSET_XFER',
    )
  }

  private validatePreviousAppCall() {
    const txn = gtxn.ApplicationCallTxn(Txn.groupIndex - 1)
    assertMatch(
      txn,
      {
        type: TransactionType.ApplicationCall,
        appId: Global.currentApplicationId,
        onCompletion: OnCompleteAction.NoOp,
      },
      'ERR:PREV_NOT_APP_CALL',
    )
    assert(txn.appArgs(0) === methodSelector('sendAsset((address,uint64)[])void'), 'ERR:PREV_NOT_SENDASSET')
  }
}
