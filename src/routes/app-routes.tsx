import {Routes, Route} from 'react-router-dom'
import {AppLayout} from '../pages/_layouts/AppLayout'
import {Home} from '../pages/app/home'
import { SearchPage } from '../pages/app/search'
import { Profile } from '../pages/app/Profile'
import { Favorites } from '../pages/app/favorites'
import { CartPage } from '../pages/app/cart'
import { ShippingPage } from '../pages/app/checkout/shipping'
import {OrdersListPage} from '../pages/app/order/list'
import {ForbiddenPage} from '../pages/errors/Forbidden'
import {NotFoundPage} from '../pages/errors/NotFound'
import { RequireSession } from './RequireSession'
import { ProductDetail } from '../pages/app/product-detail'
import { OrderDetailPage } from '../pages/app/order/detail'
import { PurchaseDetailPage } from '../pages/app/order/purchase-detail'
import { PaymentPage } from '../pages/app/checkout/payment'
import { PaymentApprovedPage } from '../pages/app/checkout/PaymentApproved'
import { StoreProfile } from '../pages/artisan/store/profile'

export function AppRoutes(){
  return(
    <Routes>
      <Route element={<AppLayout/>}>
        <Route path='/' element={<Home/>}/>
        <Route path='product/:id' element={<ProductDetail/>}/>
        <Route path='stores/:id' element={<StoreProfile publicView />}/>
        <Route path="/search" element={<SearchPage />} />
        <Route path="/403" element={<ForbiddenPage />} />
        <Route element={<RequireSession />}>
        <Route path="/favorite" element={<Favorites />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/profile/address" element={<Profile />} />
        <Route path="/profile/change-artisan" element={<Profile />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout/shipping" element={<ShippingPage />} />
        <Route path="/checkout/payment" element={<PaymentPage />} />
        <Route path="/checkout/payment/:checkoutId" element={<PaymentPage />} />
        <Route path="/checkout/success/:checkoutGroupId" element={<PaymentApprovedPage />} />
        <Route path="/orders/:orderId" element={<OrderDetailPage />} />
        <Route path="/orders/purchases/:purchaseId" element={<PurchaseDetailPage />} />
        <Route path="/orders/list" element={<OrdersListPage/>}/>
        </Route>
      </Route>
      
        <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
