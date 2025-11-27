import { Account, Asset, clone, Contract, Global, itxn, uint64 } from '@algorandfoundation/algorand-typescript'

type Destination = [Account, uint64]

export class Distributor extends Contract {
  public optin(asset: Asset) {
    itxn
      .assetTransfer({
        xferAsset: asset.id,
        assetReceiver: Global.currentApplicationAddress,
        assetAmount: 0,
      })
      .submit()
  }

  public sendAsset(asset: Asset, destinations: Destination[]) {
    for (const [account, amount] of clone(destinations)) {
      itxn
        .assetTransfer({
          xferAsset: asset.id,
          assetReceiver: account,
          assetAmount: amount,
        })
        .submit()
    }
  }

  public sendAlgo(destinations: Destination[]) {
    for (const [account, amount] of clone(destinations)) {
      itxn
        .payment({
          receiver: account,
          amount: amount,
        })
        .submit()
    }
  }
}
